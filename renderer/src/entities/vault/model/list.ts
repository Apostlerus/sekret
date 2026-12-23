import type { Label, Scope, VaultInfo, VaultSummary } from '@/shared/api'
import { msg, t } from '@/shared/i18n'

// Сундук для окна: label — название, а если его не дали — «Общее», «Общее 2»…
export type Vault = VaultSummary & { label: string }

export function labelled(info: VaultInfo | null): Vault[] {
  if (!info) return []
  const list = info.vaults ?? [{ ...info, scope: 'shared' }]
  let unnamed = 0
  return list.map((v) => ({ ...v, label: v.title || (++unnamed === 1 ? t('Общее') : t('Общее {unnamed}', { unnamed })) }))
}

// Встроенные метки (core/vault.js) хранятся по-русски, показываются на языке окна. Переименованные — как есть
const BUILT_IN: Record<string, string> = { envprod: msg('Прод'), envstage: msg('Стейдж'), envtest: msg('Тест') }
export const inLang = (labels: Label[]) => labels.map((l) => (l.name === BUILT_IN[l.id] ? { ...l, name: t(l.name) } : l))

// Открыт: записи на месте, входа не ждём
export const isOpen = (v: Vault) => !v.waiting && !v.revoked && !v.orphan && !v.broken

export const find = (vaults: Vault[], scope: Scope | null | undefined) => vaults.find((v) => v.scope === scope) ?? null
