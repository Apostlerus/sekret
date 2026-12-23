import { useState } from 'react'
import { canInvite, canWrite } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { api, type Label, type Scope } from '@/shared/api'
import { t, tr } from '@/shared/i18n'
import { Button, Dialog, Heading, IconButton, Input, PlusIcon, TagIcon, Text, TrashIcon, useToast } from '@/shared/ui'
import s from './ManageLabels.module.css'

// «Метки» в меню: прод, стейдж и тест есть сразу; их можно переименовать, убрать и добавить свои.
// Метки сундука видит вся его команда, меняют админ и помощник; у личных записей метки свои
export function ManageLabelsButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button icon={<TagIcon />} data-role="manage-labels" onClick={() => setOpen(true)}>
        {t('Метки')}
      </Button>
      {open && <ManageLabels onClose={() => setOpen(false)} />}
    </>
  )
}

function ManageLabels({ onClose }: { onClose: () => void }) {
  const { labels, vaults } = useVault()
  const several = vaults.length > 1
  return (
    <Dialog title={t('Метки')} onClose={onClose} wide>
      <Text tone="muted" size="s">
        {t('По метке сужают список и ищут. На записи их может быть несколько. Пароли метка не скрывает: чтобы разделить доступ, заведите отдельный сундук.')}
      </Text>
      {vaults
        // Из какого отозвали или где «только просмотр» — того раздела нет
        .filter((v) => canWrite(v.role))
        .map((v) => (
          <Section
            key={v.scope}
            scope={v.scope}
            title={several ? t('В сундуке «{label}»', { label: v.label }) : t('Для общих записей')}
            labels={labels.filter((l) => l.scope === v.scope)}
            editable={canInvite(v.role)}
          />
        ))}
      <Section scope="personal" title={t('Для личных записей')} labels={labels.filter((l) => l.scope === 'personal')} editable />
    </Dialog>
  )
}

function Section({ scope, title, labels, editable }: { scope: Scope; title: string; labels: Label[]; editable: boolean }) {
  const { refresh } = useVault()
  const toast = useToast()
  const [name, setName] = useState('')
  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn()
      await refresh()
    } catch (e) {
      toast(String(e))
    }
  }
  return (
    <div className={s.section} data-labels-scope={scope}>
      <Heading level={3}>{title}</Heading>
      {labels.map((l) => (
        <LabelRow
          key={l.id + l.name}
          label={l}
          editable={editable}
          onSave={(next) => act(() => api.labelPut({ scope, id: l.id, name: next }))}
          onDelete={() => act(() => api.labelDel({ scope, id: l.id }))}
        />
      ))}
      {labels.length === 0 && (
        <Text tone="muted" size="s">
          {t('Меток нет.')}
        </Text>
      )}
      {editable ? (
        <form
          className={s.add}
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            void act(async () => {
              // Встроенные метки в ядре названы по-русски: совпадение с их английским названием оно не заметит
              if (labels.some((l) => l.name.toLowerCase() === name.trim().toLowerCase())) throw tr('Такая метка уже есть')
              await api.labelPut({ scope, name: name.trim() })
              setName('')
            })
          }}
        >
          <Input name="newLabel" placeholder={t('Новая метка: «Сервера», «Бухгалтерия»')} value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" icon={<PlusIcon />} disabled={!name.trim()} data-role="add-label">
            {t('Добавить')}
          </Button>
        </form>
      ) : (
        <Text tone="muted" size="s">
          {t('Метки сундука меняют админ и помощник.')}
        </Text>
      )}
    </div>
  )
}

function LabelRow({ label, editable, onSave, onDelete }: { label: Label; editable: boolean; onSave: (name: string) => void; onDelete: () => void }) {
  const [name, setName] = useState(label.name)
  if (!editable) return <Text data-label-row={label.id}>{label.name}</Text>
  const next = name.trim()
  return (
    <form
      className={s.row}
      data-label-row={label.id}
      onSubmit={(e) => {
        e.preventDefault()
        if (next && next !== label.name) onSave(next)
      }}
    >
      <Input name="labelName" value={name} onChange={(e) => setName(e.target.value)} />
      {/* Пока название не тронули, кнопка ни к чему */}
      {next && next !== label.name && (
        <Button type="submit" variant="ghost">
          {t('Переименовать')}
        </Button>
      )}
      <IconButton label={t('Убрать метку')} size="s" data-role="del-label" onClick={onDelete}>
        <TrashIcon />
      </IconButton>
    </form>
  )
}
