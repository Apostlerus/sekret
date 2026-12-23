import { useState, type ReactNode } from 'react'
import { t } from '@/shared/i18n'
import { Select, Text } from '@/shared/ui'
import type { Vault } from '../model/list'
import { useVault } from '../model/vault'
import s from './PickVault.module.css'

// О каком сундуке окно: сначала о том, чья вкладка открыта. Подходящих несколько — pick даёт выбрать
export function usePickVault(suits: (v: Vault) => boolean = () => true): { vault: Vault | null; pick: ReactNode } {
  const { vaults, current } = useVault()
  const list = vaults.filter(suits)
  const [picked, setPicked] = useState<string | null>(null)
  const vault = list.find((v) => v.scope === (picked ?? current)) ?? list[0] ?? null
  const pick = list.length > 1 && vault && (
    <div className={s.root}>
      <Text>{t('Сундук')}</Text>
      <Select name="vault" value={vault.scope} onChange={(e) => setPicked(e.target.value)} options={list.map((v) => ({ value: v.scope, label: v.label }))} />
    </div>
  )
  return { vault, pick }
}
