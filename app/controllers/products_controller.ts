import Product from '#models/product'
import Store from '#models/store'
import type { AuthUser } from '#types/auth'
import type { HttpContext } from '@adonisjs/core/http'
import { randomUUID } from 'node:crypto'

type ProductBody = {
  name?: unknown
  description?: unknown
  sku?: unknown
  quantity?: unknown
  location?: unknown
}

function cleanText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function cleanOptionalText(value: unknown) {
  if (value === undefined) {
    return undefined
  }

  if (value === null) {
    return null
  }

  const cleaned = cleanText(value)
  return cleaned.length > 0 ? cleaned : null
}

function readQuantity(value: unknown) {
  if (value === undefined) {
    return undefined
  }

  const numberValue = Number(value)
  return Number.isInteger(numberValue) && numberValue >= 0 ? numberValue : null
}

function canViewStore(user: AuthUser, store: Store) {
  if (user.role === 'master' || store.managerId === user.id) {
    return true
  }

  return (store.sellers ?? []).some((seller) => seller.sellerId === user.id)
}

function serializeProduct(product: Product) {
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    sku: product.sku,
    quantity: product.quantity,
    location: product.location,
    store: {
      id: product.store.id,
      name: product.store.name,
      city: product.store.city,
      active: Boolean(product.store.active),
    },
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  }
}

function applyVisibleStoreFilter(query: any, user: AuthUser, storeId?: string) {
  query.whereHas('store', (storeQuery: any) => {
    if (storeId) {
      storeQuery.where('id', storeId)
    }

    if (user.role === 'gestor') {
      storeQuery.where('manager_id', user.id)
    }

    if (user.role === 'vendedor') {
      storeQuery.whereHas('sellers', (sellerQuery: any) => {
        sellerQuery.where('seller_id', user.id)
      })
    }
  })
}

async function queryProductWithStore(productId: string) {
  return Product.query()
    .where('id', productId)
    .preload('store', (storeQuery) => {
      storeQuery.preload('sellers')
    })
    .first()
}

async function queryStoreForProduct(storeId: string) {
  return Store.query().where('id', storeId).preload('sellers').first()
}

async function ensureCanManageStore(ctx: HttpContext, storeId: string) {
  const store = await Store.find(storeId)

  if (!store) {
    ctx.response.status(404).send({ error: 'Loja não encontrada' })
    return null
  }

  if (ctx.authUser?.role !== 'master' && store.managerId !== ctx.authUser?.id) {
    ctx.response.status(403).send({ error: 'Você não pode gerenciar esta loja' })
    return null
  }

  return store
}

async function ensureCanManageProduct(ctx: HttpContext, productId: string) {
  const product = await queryProductWithStore(productId)

  if (!product) {
    ctx.response.status(404).send({ error: 'Produto não encontrado' })
    return null
  }

  if (ctx.authUser?.role !== 'master' && product.store.managerId !== ctx.authUser?.id) {
    ctx.response.status(403).send({ error: 'Você não pode gerenciar este produto' })
    return null
  }

  return product
}

function fillCreateProduct(product: Product, body: ProductBody) {
  const name = cleanText(body.name)

  if (!name) {
    return 'Nome do produto é obrigatório'
  }

  const quantity = readQuantity(body.quantity)

  if (quantity === null) {
    return 'Quantidade inválida'
  }

  product.name = name
  product.description = cleanOptionalText(body.description) ?? null
  product.sku = cleanOptionalText(body.sku) ?? null
  product.quantity = quantity ?? 0
  product.location = cleanOptionalText(body.location) ?? null

  return null
}

function fillUpdateProduct(product: Product, body: ProductBody) {
  if (body.name !== undefined) {
    const name = cleanText(body.name)

    if (!name) {
      return 'Nome do produto é obrigatório'
    }

    product.name = name
  }

  if (body.description !== undefined) {
    product.description = cleanOptionalText(body.description) ?? null
  }

  if (body.sku !== undefined) {
    product.sku = cleanOptionalText(body.sku) ?? null
  }

  if (body.quantity !== undefined) {
    const quantity = readQuantity(body.quantity)

    if (quantity === null || quantity === undefined) {
      return 'Quantidade inválida'
    }

    product.quantity = quantity
  }

  if (body.location !== undefined) {
    product.location = cleanOptionalText(body.location) ?? null
  }

  return null
}

export default class ProductsController {
  async index(ctx: HttpContext) {
    const query = Product.query()
      .preload('store', (storeQuery) => {
        storeQuery.preload('sellers')
      })
      .orderBy('created_at', 'desc')

    applyVisibleStoreFilter(query, ctx.authUser!, cleanText(ctx.request.input('storeId')) || undefined)

    const products = await query
    return products.map(serializeProduct)
  }

  async show(ctx: HttpContext) {
    const product = await queryProductWithStore(ctx.params.productId)

    if (!product) {
      return ctx.response.status(404).send({ error: 'Produto não encontrado' })
    }

    if (!ctx.authUser || !canViewStore(ctx.authUser, product.store)) {
      return ctx.response.status(403).send({ error: 'Você não pode visualizar este produto' })
    }

    return serializeProduct(product)
  }

  async update(ctx: HttpContext) {
    const product = await ensureCanManageProduct(ctx, ctx.params.productId)

    if (!product) {
      return
    }

    const error = fillUpdateProduct(product, ctx.request.all() as ProductBody)

    if (error) {
      return ctx.response.status(400).send({ error })
    }

    await product.save()
    const updatedProduct = await queryProductWithStore(product.id)
    return serializeProduct(updatedProduct!)
  }

  async destroy(ctx: HttpContext) {
    const product = await ensureCanManageProduct(ctx, ctx.params.productId)

    if (!product) {
      return
    }

    await product.delete()
    return { message: 'Produto removido do estoque' }
  }

  async storeProducts(ctx: HttpContext) {
    const store = await queryStoreForProduct(ctx.params.storeId)

    if (!store) {
      return ctx.response.status(404).send({ error: 'Loja não encontrada' })
    }

    if (!ctx.authUser || !canViewStore(ctx.authUser, store)) {
      return ctx.response.status(403).send({ error: 'Você não pode visualizar os produtos desta loja' })
    }

    const products = await Product.query()
      .where('store_id', store.id)
      .preload('store', (storeQuery) => {
        storeQuery.preload('sellers')
      })
      .orderBy('created_at', 'desc')

    return products.map(serializeProduct)
  }

  async createForStore(ctx: HttpContext) {
    const store = await ensureCanManageStore(ctx, ctx.params.storeId)

    if (!store) {
      return
    }

    const product = new Product()
    product.id = randomUUID()
    product.storeId = store.id

    const error = fillCreateProduct(product, ctx.request.all() as ProductBody)

    if (error) {
      return ctx.response.status(400).send({ error })
    }

    await product.save()
    const createdProduct = await queryProductWithStore(product.id)
    return ctx.response.status(201).send(serializeProduct(createdProduct!))
  }
}
