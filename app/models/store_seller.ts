import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { DateTime } from 'luxon'
import Store from './store.js'
import User from './user.js'

export default class StoreSeller extends BaseModel {
  public static table = 'store_sellers'
  public static selfAssignPrimaryKey = true

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare storeId: string

  @column()
  declare sellerId: string

  @belongsTo(() => Store)
  declare store: BelongsTo<typeof Store>

  @belongsTo(() => User, {
    foreignKey: 'sellerId',
  })
  declare seller: BelongsTo<typeof User>

  @column.dateTime({ autoCreate: true })
  declare assignedAt: DateTime
}
