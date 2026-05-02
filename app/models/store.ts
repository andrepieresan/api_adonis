import { BaseModel, belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import { DateTime } from 'luxon'
import Product from './product.js'
import StoreSeller from './store_seller.js'
import User from './user.js'

export default class Store extends BaseModel {
  public static selfAssignPrimaryKey = true

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare name: string

  @column()
  declare description: string | null

  @column()
  declare city: string | null

  @column()
  declare commissionRate: number

  @column()
  declare active: boolean

  @column()
  declare managerId: string

  @belongsTo(() => User, {
    foreignKey: 'managerId',
  })
  declare manager: BelongsTo<typeof User>

  @hasMany(() => StoreSeller)
  declare sellers: HasMany<typeof StoreSeller>

  @hasMany(() => Product)
  declare products: HasMany<typeof Product>

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime
}
