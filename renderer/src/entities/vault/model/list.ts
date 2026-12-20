import type { Scope, VaultInfo, VaultSummary } from '@/shared/api'

// Сундук для окна: label — название, а если его не дали — «Общее», «Общее 2»…
export type Vault = VaultSummary & { label: string }

export function labelled(info: VaultInfo | null): Vault[] {
  if (!info) return []
  const list = info.vaults ?? [{ ...info, scope: 'shared' }]
  let unnamed = 0
  return list.map((v) => ({ ...v, label: v.title || (++unnamed === 1 ? 'Общее' : `Общее ${unnamed}`) }))
}

// Открыт: записи на месте, входа не ждём
export const isOpen = (v: Vault) => !v.waiting && !v.revoked && !v.orphan && !v.broken

export const find = (vaults: Vault[], scope: Scope | null | undefined) => vaults.find((v) => v.scope === scope) ?? null
