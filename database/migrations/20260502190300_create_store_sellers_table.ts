import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'store_sellers'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.string('id').primary()
      table.string('store_id').notNullable().references('id').inTable('stores').onDelete('CASCADE')
      table.string('seller_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
      table.timestamp('assigned_at').notNullable()

      table.unique(['store_id', 'seller_id'])
      table.index(['seller_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
