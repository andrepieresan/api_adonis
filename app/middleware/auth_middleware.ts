import env from '#start/env'
import type { AuthUser } from '#types/auth'
import { isRole } from '#types/auth'
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import jwt from 'jsonwebtoken'

type JwtPayload = {
  sub?: string
  id?: string
  email?: string
  role?: string
}

export default class AuthMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const authorization = ctx.request.header('authorization')

    if (!authorization?.startsWith('Bearer ')) {
      return ctx.response.status(401).send({ error: 'Token inválido ou ausente' })
    }

    const token = authorization.replace('Bearer ', '').trim()

    try {
      const payload = jwt.verify(token, env.get('JWT_SECRET')) as JwtPayload
      const id = payload.id ?? payload.sub

      if (!id || !payload.email || !isRole(payload.role)) {
        return ctx.response.status(401).send({ error: 'Token inválido ou ausente' })
      }

      ctx.authUser = {
        sub: id,
        id,
        email: payload.email,
        role: payload.role,
      } satisfies AuthUser

      return next()
    } catch {
      return ctx.response.status(401).send({ error: 'Token inválido ou ausente' })
    }
  }
}
