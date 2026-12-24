import { useState, type ReactNode } from 'react'
import type { Scope } from '@/shared/api'
import { t } from '@/shared/i18n'
import { Select, Text } from '@/shared/ui'
import type { Vault } from '../model/list'
import { useVault } from '../model/vault'
import s from './PickVault.module.css'

// О каком сундуке окно: сначала о том, чья вкладка открыта. Подходящих несколько (several) — pick даёт выбрать.
// only — окно позвали из меню на вкладке: сундук уже выбран, другой не подставляем
export function usePickVault(suits: (v: Vault) => boolean = () => true, only?: Scope): { vault: Vault | null; pick: ReactNode; several: boolean } {
  const { vaults, current } = useVault()
  const list = vaults.filter(suits)
  const [picked, setPicked] = useState<string | null>(null)
  const vault = list.find((v) => v.scope === (only ?? picked ?? current)) ?? (only ? null : list[0]) ?? null
  const several = list.length > 1
  const pick = several && vault && !only && (
    <div className={s.root}>
      <Text>{t('Сундук')}</Text>
      <Select name="vault" value={vault.scope} onChange={(e) => setPicked(e.target.value)} options={list.map((v) => ({ value: v.scope, label: v.label }))} />
    </div>
  )
  return { vault, pick, several }
}
