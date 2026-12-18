import type { Role } from '@/shared/api'

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'админ',
  helper: 'помощник',
  helper2: 'второй помощник',
  member: 'участник',
  viewer: 'только просмотр'
}

// Права — как в ядре (core/vault.js); здесь только чтобы не показывать кнопки, которые ядро всё равно отклонит
export const canWrite = (role: Role | null | undefined) => role === 'admin' || role === 'helper' || role === 'helper2' || role === 'member'
export const canInvite = (role: Role | null | undefined) => role === 'admin' || role === 'helper'
export const isAdmin = (role: Role | null | undefined) => role === 'admin'

// Второго помощника назначают из уже принятых: в приглашении этой роли нет
export const assignable = (role: Role | null | undefined): Role[] => (isAdmin(role) ? ['member', 'viewer', 'helper', 'helper2'] : [])

// Какие роли можно дать при приглашении или сменой роли: помощника назначает только админ
export const grantable = (role: Role | null | undefined): Role[] =>
  isAdmin(role) ? ['member', 'viewer', 'helper'] : canInvite(role) ? ['member', 'viewer'] : []
