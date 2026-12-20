import { useState, type ReactNode } from 'react'
import { canInvite, canWrite } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { api, type Scope, type VaultTab } from '@/shared/api'
import { Button, Dialog, Heading, IconButton, Input, PlusIcon, Text, TrashIcon, useToast } from '@/shared/ui'
import s from './ManageTabs.module.css'

// «+» в ряду вкладок: сундуки (top — их рисует срез manage-vaults) и свои вкладки. Общие видны всей команде, создают и меняют их админ и помощник;
// личные видны только вам. Записи раскладывают по вкладкам в форме записи
export function ManageTabsButton({ top }: { top?: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <IconButton label="Сундуки и вкладки" size="s" data-role="manage-tabs" onClick={() => setOpen(true)}>
        <PlusIcon />
      </IconButton>
      {open && <ManageTabs top={top} onClose={() => setOpen(false)} />}
    </>
  )
}

// Среды: прод, стейдж, тест есть сразу; их можно переименовать, убрать и добавить свои.
// Кнопка стоит внутри формы новой записи, а в окне свои формы, поэтому окно рисует доска, а не кнопка
export function ManageEnvsButton({ onClick }: { onClick: () => void }) {
  return (
    <IconButton label="Среды" size="s" data-role="manage-envs" onClick={onClick}>
      <PlusIcon />
    </IconButton>
  )
}

export function ManageEnvs({ onClose }: { onClose: () => void }) {
  const { envs, vaults } = useVault()
  const several = vaults.length > 1
  const places = usePlaces()
  return (
    <Dialog title="Среды" onClose={onClose} wide>
      <Text tone="muted" size="s">
        Среда отмечает запись и сужает список внутри любой вкладки. Пароли она не скрывает: записи любой среды видят все участники сундука. Чтобы разделить
        доступ, заведите отдельный сундук.
      </Text>
      {places.map((v) => (
        <TabSection
          key={v.scope}
          env
          scope={v.scope}
          title={several ? `В сундуке «${v.label}»` : 'Для общих записей'}
          tabs={envs.filter((t) => t.scope === v.scope)}
          editable={canInvite(v.role)}
          readOnlyNote="Среды сундука меняют админ и помощник."
        />
      ))}
      <TabSection env scope="personal" title="Для личных записей" tabs={envs.filter((t) => t.scope === 'personal')} editable />
    </Dialog>
  )
}

function ManageTabs({ top, onClose }: { top?: ReactNode; onClose: () => void }) {
  const { tabs, vaults } = useVault()
  const several = vaults.length > 1
  // Вкладки сундука меняют админ и помощник. Из какого отозвали или где «только просмотр» — того раздела нет
  const places = usePlaces()
  return (
    <Dialog title="Сундуки и вкладки" onClose={onClose} wide>
      {top}
      <Heading level={3}>Свои вкладки</Heading>
      <Text tone="muted" size="s">
        Запись можно положить в несколько вкладок сразу: в форме записи — щелчок по названию вкладки. Убранная вкладка записи не удаляет.
      </Text>
      {places.map((v) => (
        <TabSection
          key={v.scope}
          scope={v.scope}
          title={several ? `«${v.label}» — видят его участники` : 'Общие — видит вся команда'}
          tabs={tabs.filter((t) => t.scope === v.scope)}
          editable={canInvite(v.role)}
          readOnlyNote="Вкладки сундука создают и меняют админ и помощник."
        />
      ))}
      <TabSection scope="personal" title="Личные — видите только вы" tabs={tabs.filter((t) => t.scope === 'personal')} editable />
    </Dialog>
  )
}

const usePlaces = () => useVault().vaults.filter((v) => canWrite(v.role))

function TabSection({
  env = false,
  scope,
  title,
  tabs,
  editable,
  readOnlyNote
}: {
  env?: boolean
  scope: Scope
  title: string
  tabs: VaultTab[]
  editable: boolean
  readOnlyNote?: string
}) {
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
    <div className={s.section} data-tabs-scope={scope}>
      <Heading level={3}>{title}</Heading>
      {tabs.map((t) => (
        <TabRow
          key={t.id + t.name}
          env={env}
          tab={t}
          editable={editable}
          onSave={(n) => act(() => api.tabPut({ scope, id: t.id, name: n, env }))}
          onDelete={() => act(() => api.tabDel({ scope, id: t.id }))}
        />
      ))}
      {tabs.length === 0 && (
        <Text tone="muted" size="s">
          {env ? 'Сред нет.' : 'Вкладок пока нет.'}
        </Text>
      )}
      {editable ? (
        <form
          className={s.add}
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            void act(async () => {
              await api.tabPut({ scope, name: name.trim(), env })
              setName('')
            })
          }}
        >
          <Input
            name="newTab"
            placeholder={env ? 'Новая среда: «Демо», «Предпрод»' : 'Новая вкладка: «Сервера», «Бухгалтерия»'}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button type="submit" icon={<PlusIcon />} disabled={!name.trim()} data-role="add-tab">
            Добавить
          </Button>
        </form>
      ) : (
        readOnlyNote && (
          <Text tone="muted" size="s">
            {readOnlyNote}
          </Text>
        )
      )}
    </div>
  )
}

function TabRow({
  tab,
  env,
  editable,
  onSave,
  onDelete
}: {
  tab: VaultTab
  env: boolean
  editable: boolean
  onSave: (name: string) => void
  onDelete: () => void
}) {
  const [name, setName] = useState(tab.name)
  if (!editable) return <Text data-tab-row={tab.id}>{tab.name}</Text>
  return (
    <form
      className={s.row}
      data-tab-row={tab.id}
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim() && name.trim() !== tab.name) onSave(name.trim())
      }}
    >
      <Input name="tabName" value={name} onChange={(e) => setName(e.target.value)} />
      <Button type="submit" variant="ghost" disabled={!name.trim() || name.trim() === tab.name}>
        Переименовать
      </Button>
      <IconButton label={env ? 'Убрать среду' : 'Убрать вкладку'} size="s" data-role="del-tab" onClick={onDelete}>
        <TrashIcon />
      </IconButton>
    </form>
  )
}
