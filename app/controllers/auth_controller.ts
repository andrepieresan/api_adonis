import env from '#start/env'
import { isRole, type Role } from '#types/auth'
import PasswordResetToken from '#models/password_reset_token'
import User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import hash from '@adonisjs/core/services/hash'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { DateTime } from 'luxon'
import jwt from 'jsonwebtoken'

const passwordResetSuccessMessage =
  'Se o e-mail estiver cadastrado, enviaremos instruções para redefinir a senha.'

type CreateUserBody = {
  name?: unknown
  email?: unknown
  password?: unknown
  role?: unknown
}

type LoginBody = {
  email?: unknown
  password?: unknown
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase()
}

function cleanText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function publicUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  }
}

function publicUserWithTimestamps(user: User) {
  return {
    ...publicUser(user),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }
}

function hashPasswordResetToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

function getPasswordResetTokenTtlMinutes() {
  const ttl = env.get('PASSWORD_RESET_TOKEN_TTL_MINUTES')
  return ttl && ttl > 0 ? ttl : 30
}

export default class AuthController {
  async store({ request, response }: HttpContext) {
    const body = request.all() as CreateUserBody
    const name = cleanText(body.name)
    const email = cleanText(body.email)
    const password = cleanText(body.password)

    if (!name) {
      return response.status(400).send({ error: 'Nome é obrigatório' })
    }

    if (!email || !email.includes('@')) {
      return response.status(400).send({ error: 'E-mail inválido' })
    }

    if (password.length < 6) {
      return response.status(400).send({ error: 'Senha deve ter ao menos 6 caracteres' })
    }

    if (!isRole(body.role)) {
      return response.status(400).send({ error: 'Role inválida' })
    }

    const normalizedEmail = normalizeEmail(email)
    const existingUser = await User.findBy('email', normalizedEmail)

    if (existingUser) {
      return response.status(409).send({ error: 'E-mail já cadastrado' })
    }

    const user = await User.create({
      id: randomUUID(),
      name,
      email: normalizedEmail,
      password: await hash.make(password),
      role: body.role,
    })

    return response.status(201).send(publicUser(user))
  }

  async login({ request, response }: HttpContext) {
    const body = request.all() as LoginBody
    const email = cleanText(body.email)
    const password = cleanText(body.password)

    if (!email || !password) {
      return response.status(400).send({ error: 'E-mail e senha são obrigatórios' })
    }

    const user = await User.findBy('email', normalizeEmail(email))

    if (!user || !(await hash.verify(user.password, password))) {
      return response.status(401).send({ error: 'Credenciais inválidas' })
    }

    const token = jwt.sign(
      {
        sub: user.id,
        id: user.id,
        email: user.email,
        role: user.role as Role,
      },
      env.get('JWT_SECRET'),
      { expiresIn: '1h' }
    )

    return response.send({
      token,
      user: publicUser(user),
    })
  }

  async forgotPassword({ request }: HttpContext) {
    const email = cleanText(request.input('email'))

    if (!email) {
      return { message: passwordResetSuccessMessage }
    }

    const user = await User.findBy('email', normalizeEmail(email))

    if (!user) {
      return { message: passwordResetSuccessMessage }
    }

    const resetToken = randomBytes(32).toString('hex')
    const expiresAt = DateTime.now().plus({ minutes: getPasswordResetTokenTtlMinutes() })

    await PasswordResetToken.query().where('user_id', user.id).delete()
    await PasswordResetToken.create({
      id: randomUUID(),
      userId: user.id,
      tokenHash: hashPasswordResetToken(resetToken),
      expiresAt,
    })

    if (env.get('NODE_ENV') === 'production') {
      return { message: passwordResetSuccessMessage }
    }

    return {
      message: passwordResetSuccessMessage,
      resetToken,
      expiresAt,
    }
  }

  async resetPassword({ request, response }: HttpContext) {
    const token = cleanText(request.input('token'))
    const newPassword = cleanText(request.input('newPassword'))

    if (token.length < 64 || newPassword.length < 6) {
      return response.status(400).send({ error: 'Token inválido ou expirado' })
    }

    const passwordResetToken = await PasswordResetToken.findBy('tokenHash', hashPasswordResetToken(token))

    if (!passwordResetToken || passwordResetToken.expiresAt.toMillis() < Date.now()) {
      return response.status(400).send({ error: 'Token inválido ou expirado' })
    }

    const user = await User.find(passwordResetToken.userId)

    if (!user) {
      return response.status(400).send({ error: 'Token inválido ou expirado' })
    }

    user.password = await hash.make(newPassword)
    await user.save()
    await PasswordResetToken.query().where('user_id', user.id).delete()

    return response.send({ message: 'Senha redefinida com sucesso' })
  }

  async me({ authUser }: HttpContext) {
    return { user: authUser }
  }

  async index() {
    const users = await User.query().orderBy('created_at', 'desc')
    return users.map(publicUserWithTimestamps)
  }
}
