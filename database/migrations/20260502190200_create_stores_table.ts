import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'stores'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.string('id').primary()
      table.string('name').notNullable()
      table.text('description').nullable()
      table.string('city').nullable()
      table.float('commission_rate').notNullable().defaultTo(0)
      table.boolean('active').notNullable().defaultTo(true)
      table.string('manager_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').notNullable()

      table.index(['manager_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
