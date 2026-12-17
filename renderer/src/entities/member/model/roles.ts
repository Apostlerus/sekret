import type { Role } from '@/shared/api'

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'админ',
  helper: 'помощник',
  member: 'участник',
  viewer: 'только просмотр'
}

// Права — как в ядре (core/vault.js); здесь только чтобы не показывать кнопки, которые ядро всё равно отклонит
export const canWrite = (role: Role | null | undefined) => role === 'admin' || role === 'helper' || role === 'member'
export const canInvite = (role: Role | null | undefined) => role === 'admin' || role === 'helper'
export const isAdmin = (role: Role | null | undefined) => role === 'admin'

// Какие роли можно дать при приглашении или сменой роли: помощника назначает только админ
export const grantable = (role: Role | null | undefined): Role[] =>
  isAdmin(role) ? ['member', 'viewer', 'helper'] : canInvite(role) ? ['member', 'viewer'] : []
