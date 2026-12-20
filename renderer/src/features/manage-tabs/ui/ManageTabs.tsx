import { useState } from 'react'
import { canInvite, canWrite } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { api, type Scope, type VaultTab } from '@/shared/api'
import { Button, Dialog, Heading, IconButton, Input, PlusIcon, Text, TrashIcon, useToast } from '@/shared/ui'
import s from './ManageTabs.module.css'

// «+» в ряду вкладок: свои вкладки. Общие видны всей команде, создают и меняют их админ и помощник;
// личные видны только вам. Записи раскладывают по вкладкам в форме записи
export function ManageTabsButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <IconButton label="Свои вкладки" size="s" data-role="manage-tabs" onClick={() => setOpen(true)}>
        <PlusIcon />
      </IconButton>
      {open && <ManageTabs onClose={() => setOpen(false)} />}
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
  const { info, envs } = useVault()
  const shared = canWrite(info?.role) || canInvite(info?.role)
  return (
    <Dialog title="Среды" onClose={onClose} wide>
      <Text tone="muted" size="s">
        Среда отмечает запись и сужает список внутри любой вкладки. Пароли она не скрывает: общие записи любой среды видит вся команда.
      </Text>
      {shared && (
        <TabSection
          env
          scope="shared"
          title="Для общих записей"
          tabs={envs.filter((t) => t.scope === 'shared')}
          editable={canInvite(info?.role)}
          readOnlyNote="Общие среды меняют админ и помощник."
        />
      )}
      <TabSection env scope="personal" title="Для личных записей" tabs={envs.filter((t) => t.scope === 'personal')} editable />
    </Dialog>
  )
}

function ManageTabs({ onClose }: { onClose: () => void }) {
  const { info, tabs } = useVault()
  // Общий сундук: вкладки меняют админ и помощник; если общего сундука нет (отозван) — только личные
  const shared = canWrite(info?.role) || canInvite(info?.role)
  return (
    <Dialog title="Свои вкладки" onClose={onClose} wide>
      <Text tone="muted" size="s">
        Запись можно положить в несколько вкладок сразу: в форме записи — щелчок по названию вкладки. Убранная вкладка записи не удаляет.
      </Text>
      {shared && (
        <TabSection
          scope="shared"
          title="Общие — видит вся команда"
          tabs={tabs.filter((t) => t.scope === 'shared')}
          editable={canInvite(info?.role)}
          readOnlyNote="Общие вкладки создают и меняют админ и помощник."
        />
      )}
      <TabSection scope="personal" title="Личные — видите только вы" tabs={tabs.filter((t) => t.scope === 'personal')} editable />
    </Dialog>
  )
}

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
