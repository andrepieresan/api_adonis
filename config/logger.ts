import app from '@adonisjs/core/services/app'
import { defineConfig, targets } from '@adonisjs/core/logger'

const loggerConfig = defineConfig({
  default: 'app',
  loggers: {
    app: {
      enabled: true,
      name: envName(),
      level: process.env.LOG_LEVEL || 'info',
      transport: {
        targets: targets().pushIf(!app.inProduction, targets.pretty()).toArray(),
      },
    },
  },
})

function envName() {
  return process.env.NODE_ENV || 'development'
}

export default loggerConfig
