export const roles = ['vendedor', 'gestor', 'master'] as const

export type Role = (typeof roles)[number]

export type AuthUser = {
  sub: string
  id: string
  email: string
  role: Role
}

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && roles.includes(value as Role)
}

declare module '@adonisjs/core/http' {
  export interface HttpContext {
    authUser?: AuthUser
  }
}
