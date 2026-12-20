import { useVault, type Vault } from '@/entities/vault'
import { api } from '@/shared/api'
import { Select, Text, useToast } from '@/shared/ui'
import s from './Handover.module.css'

const OPTIONS = [
  { value: '3', label: '3 месяца' },
  { value: '6', label: '6 месяцев' },
  { value: '12', label: '12 месяцев' },
  { value: '0', label: 'не передавать' }
]

// Срок молчания админа, после которого помощник может заявить его права
export function HandoverTerm({ vault }: { vault: Vault }) {
  const { refresh } = useVault()
  const toast = useToast()
  const admin = vault.admin
  if (!admin) return null
  const save = async (months: number) => {
    try {
      await api.setHandover(vault.scope, months)
      await refresh()
      toast('Срок сохранён')
    } catch (e) {
      toast(String(e))
    }
  }
  return (
    <>
      <div className={s.row}>
        <Text>Если я не появляюсь</Text>
        <Select name="handoverMonths" value={String(admin.months)} onChange={(e) => save(Number(e.target.value))} options={OPTIONS} />
      </div>
      <Text tone="muted" size="s">
        {admin.months === 0
          ? 'Права админа не перейдут никому: останется только лист восстановления.'
          : 'После этого срока помощник может заявить права админа. Заявку видят все, и ещё 14 дней она ждёт: откроете Секретницу — заявка снимется сама.'}
        {admin.months !== 0 && admin.devices <= 2 ? ' В сундуке вас двое, поэтому срок считается только по часам помощника: проверить его некому.' : ''}
      </Text>
    </>
  )
}
