import type { Role } from '#types/auth'
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

export default class RoleMiddleware {
  async handle(ctx: HttpContext, next: NextFn, allowedRoles: Role[]) {
    if (!ctx.authUser) {
      return ctx.response.status(401).send({ error: 'Token inválido ou ausente' })
    }

    if (!allowedRoles.includes(ctx.authUser.role)) {
      return ctx.response.status(403).send({ error: 'Acesso negado: permissão insuficiente' })
    }

    return next()
  }
}
