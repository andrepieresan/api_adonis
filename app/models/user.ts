import { BaseModel, column, hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import { DateTime } from 'luxon'
import PasswordResetToken from './password_reset_token.js'
import Store from './store.js'
import StoreSeller from './store_seller.js'

export default class User extends BaseModel {
  public static selfAssignPrimaryKey = true

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare name: string

  @column()
  declare email: string

  @column({ serializeAs: null })
  declare password: string

  @column()
  declare role: string

  @hasMany(() => Store, {
    foreignKey: 'managerId',
  })
  declare managedStores: HasMany<typeof Store>

  @hasMany(() => StoreSeller, {
    foreignKey: 'sellerId',
  })
  declare sellerStores: HasMany<typeof StoreSeller>

  @hasMany(() => PasswordResetToken)
  declare passwordResetTokens: HasMany<typeof PasswordResetToken>

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime
}
