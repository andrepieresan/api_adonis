import Store from '#models/store'
import StoreSeller from '#models/store_seller'
import User from '#models/user'
import type { AuthUser } from '#types/auth'
import type { HttpContext } from '@adonisjs/core/http'
import { randomUUID } from 'node:crypto'

type StoreBody = {
  name?: unknown
  description?: unknown
  city?: unknown
  commissionRate?: unknown
  active?: unknown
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

function readCommissionRate(value: unknown) {
  if (value === undefined) {
    return undefined
  }

  const numberValue = Number(value)
  return Number.isFinite(numberValue) && numberValue >= 0 && numberValue <= 100 ? numberValue : null
}

function publicUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  }
}

function serializeStore(store: Store) {
  return {
    id: store.id,
    name: store.name,
    description: store.description,
    city: store.city,
    commissionRate: store.commissionRate,
    active: Boolean(store.active),
    manager: store.manager ? publicUser(store.manager) : null,
    sellers: (store.sellers ?? []).map((storeSeller) => ({
      assignedAt: storeSeller.assignedAt,
      ...publicUser(storeSeller.seller),
    })),
    createdAt: store.createdAt,
    updatedAt: store.updatedAt,
  }
}

function canViewStore(user: AuthUser, store: Store) {
  if (user.role === 'master' || store.managerId === user.id) {
    return true
  }

  return (store.sellers ?? []).some((seller) => seller.sellerId === user.id)
}

async function queryStoreWithRelations(storeId: string) {
  return Store.query()
    .where('id', storeId)
    .preload('manager')
    .preload('sellers', (query) => {
      query.orderBy('assigned_at', 'desc').preload('seller')
    })
    .first()
}

async function ensureCanManageStore({ authUser, response }: HttpContext, storeId: string) {
  const store = await Store.find(storeId)

  if (!store) {
    response.status(404).send({ error: 'Loja não encontrada' })
    return null
  }

  if (authUser?.role !== 'master' && store.managerId !== authUser?.id) {
    response.status(403).send({ error: 'Você não pode gerenciar esta loja' })
    return null
  }

  return store
}

export default class StoresController {
  async index({ authUser }: HttpContext) {
    const query = Store.query()
      .preload('manager')
      .preload('sellers', (sellerQuery) => {
        sellerQuery.orderBy('assigned_at', 'desc').preload('seller')
      })
      .orderBy('created_at', 'desc')

    if (authUser?.role === 'gestor') {
      query.where('manager_id', authUser.id)
    }

    if (authUser?.role === 'vendedor') {
      query.whereHas('sellers', (sellerQuery) => {
        sellerQuery.where('seller_id', authUser.id)
      })
    }

    const stores = await query
    return stores.map(serializeStore)
  }

  async show(ctx: HttpContext) {
    const store = await queryStoreWithRelations(ctx.params.storeId)

    if (!store) {
      return ctx.response.status(404).send({ error: 'Loja não encontrada' })
    }

    if (!ctx.authUser || !canViewStore(ctx.authUser, store)) {
      return ctx.response.status(403).send({ error: 'Você não pode visualizar esta loja' })
    }

    return serializeStore(store)
  }

  async store(ctx: HttpContext) {
    const body = ctx.request.all() as StoreBody
    const name = cleanText(body.name)

    if (!name) {
      return ctx.response.status(400).send({ error: 'Nome da loja é obrigatório' })
    }

    const commissionRate = readCommissionRate(body.commissionRate)

    if (commissionRate === null) {
      return ctx.response.status(400).send({ error: 'Taxa de comissão inválida' })
    }

    const store = await Store.create({
      id: randomUUID(),
      name,
      description: cleanOptionalText(body.description) ?? null,
      city: cleanOptionalText(body.city) ?? null,
      commissionRate: commissionRate ?? 0,
      active: typeof body.active === 'boolean' ? body.active : true,
      managerId: ctx.authUser!.id,
    })

    const createdStore = await queryStoreWithRelations(store.id)
    return ctx.response.status(201).send(serializeStore(createdStore!))
  }

  async update(ctx: HttpContext) {
    const store = await ensureCanManageStore(ctx, ctx.params.storeId)

    if (!store) {
      return
    }

    const body = ctx.request.all() as StoreBody

    if (body.name !== undefined) {
      const name = cleanText(body.name)

      if (!name) {
        return ctx.response.status(400).send({ error: 'Nome da loja é obrigatório' })
      }

      store.name = name
    }

    if (body.description !== undefined) {
      store.description = cleanOptionalText(body.description) ?? null
    }

    if (body.city !== undefined) {
      store.city = cleanOptionalText(body.city) ?? null
    }

    if (body.commissionRate !== undefined) {
      const commissionRate = readCommissionRate(body.commissionRate)

      if (commissionRate === null || commissionRate === undefined) {
        return ctx.response.status(400).send({ error: 'Taxa de comissão inválida' })
      }

      store.commissionRate = commissionRate
    }

    if (body.active !== undefined) {
      if (typeof body.active !== 'boolean') {
        return ctx.response.status(400).send({ error: 'Status ativo inválido' })
      }

      store.active = body.active
    }

    await store.save()

    const updatedStore = await queryStoreWithRelations(store.id)
    return serializeStore(updatedStore!)
  }

  async addSeller(ctx: HttpContext) {
    const store = await ensureCanManageStore(ctx, ctx.params.storeId)

    if (!store) {
      return
    }

    const sellerId = cleanText(ctx.request.input('sellerId'))
    const seller = sellerId ? await User.find(sellerId) : null

    if (!seller) {
      return ctx.response.status(404).send({ error: 'Vendedor não encontrado' })
    }

    if (seller.role !== 'vendedor') {
      return ctx.response.status(400).send({ error: 'Usuário informado não tem role vendedor' })
    }

    const existingLink = await StoreSeller.query()
      .where('store_id', store.id)
      .where('seller_id', seller.id)
      .first()

    if (existingLink) {
      return ctx.response.status(409).send({ error: 'Vendedor já está vinculado' })
    }

    await StoreSeller.create({
      id: randomUUID(),
      storeId: store.id,
      sellerId: seller.id,
    })

    const updatedStore = await queryStoreWithRelations(store.id)
    return ctx.response.status(201).send(serializeStore(updatedStore!))
  }

  async removeSeller(ctx: HttpContext) {
    const store = await ensureCanManageStore(ctx, ctx.params.storeId)

    if (!store) {
      return
    }

    const link = await StoreSeller.query()
      .where('store_id', store.id)
      .where('seller_id', ctx.params.sellerId)
      .first()

    if (!link) {
      return ctx.response.status(404).send({ error: 'Vendedor não estava vinculado a esta loja' })
    }

    await link.delete()
    return { message: 'Vendedor removido da loja' }
  }
}
