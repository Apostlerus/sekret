import { useEffect, useState, type ReactNode } from 'react'
import { customTab, envKey, FieldsEditor, filledFields, PasswordField, TabChips, type ScopeFilter } from '@/entities/entry'
import { useVault } from '@/entities/vault'
import { api, type Field, type Scope } from '@/shared/api'
import { Button, Input, PlusIcon, Select, useToast } from '@/shared/ui'
import s from './AddEntry.module.css'

const empty = { site: '', login: '', password: '', note: '' }

// Новая запись. Общая или личная: по умолчанию туда, где открыта вкладка; со вкладки «Все» — в общее
// sharedAllowed — можно ли писать в общий сундук («только просмотр» добавляет лишь личные записи)
// env — среда, выбранная фильтром: новая запись получает её; envExtra — кнопка «Среды» в конце ряда
export function AddEntry({
  tab,
  sharedAllowed = true,
  env = null,
  envExtra
}: {
  tab: ScopeFilter
  sharedAllowed?: boolean
  env?: string | null
  envExtra?: ReactNode
}) {
  const { refresh, tabs, envs } = useVault()
  // Со своей вкладки запись ложится в неё (и в её сундук — общий или личный)
  const custom = customTab(tab)
  const toast = useToast()
  const [form, setForm] = useState(empty)
  // Свои поля сверх логина и пароля: токен, ключ API
  const [fields, setFields] = useState<Field[]>([])
  const initial = (): Scope =>
    custom ? (custom.scope === 'shared' && !sharedAllowed ? 'personal' : custom.scope) : tab === 'personal' || !sharedAllowed ? 'personal' : 'shared'
  const [scope, setScope] = useState<Scope>(initial)
  const initialTabs = () => (custom && custom.scope === initial() ? [custom.id] : [])
  const [inTabs, setInTabs] = useState<string[]>(initialTabs)
  // Среду помним по названию: у общих и личных записей среды свои
  const [inEnv, setInEnv] = useState<string | null>(env)
  const scopeEnvs = envs.filter((v) => v.scope === scope)
  const picked = scopeEnvs.filter((v) => envKey(v) === inEnv).map((v) => v.id)
  // Пароль после добавления снова под точками: поле пересоздаётся с новым ключом
  const [round, setRound] = useState(0)

  useEffect(() => {
    setScope(initial())
    setInTabs(initialTabs())
  }, [tab, sharedAllowed])

  useEffect(() => setInEnv(env), [env])

  const set = (key: keyof typeof empty) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  return (
    <form
      className={s.root}
      data-role="add"
      onSubmit={async (e) => {
        e.preventDefault()
        try {
          await api.put({ scope, ...form, fields: filledFields(fields), tabs: [...inTabs, ...picked] })
          setForm(empty)
          setFields([])
          setInTabs(initialTabs())
          setInEnv(env)
          setRound(round + 1)
          await refresh()
        } catch (err) {
          toast(String(err))
        }
      }}
    >
      <div className={s.row}>
        <Input name="site" placeholder="Сайт или куда: host:22, Wi-Fi" required value={form.site} onChange={set('site')} />
        <Input name="login" placeholder="Логин" value={form.login} onChange={set('login')} />
        <PasswordField
          onPick={(password) => setForm({ ...form, password })}
          key={round}
          name="password"
          placeholder="Пароль"
          value={form.password}
          onChange={set('password')}
        />
        <Input name="note" placeholder="Комментарий" value={form.note} onChange={set('note')} />
        <Select
          name="scope"
          title="Кто видит запись"
          value={scope}
          onChange={(e) => {
            setScope(e.target.value as Scope)
            setInTabs([])
          }}
          options={
            sharedAllowed
              ? [
                  { value: 'shared', label: 'Общее' },
                  { value: 'personal', label: 'Личное' }
                ]
              : [{ value: 'personal', label: 'Личное' }]
          }
        />
        <Button type="submit" variant="primary" icon={<PlusIcon />}>
          Добавить
        </Button>
      </div>
      <FieldsEditor fields={fields} onChange={setFields} />
      <TabChips tabs={tabs.filter((t) => t.scope === scope)} value={inTabs} onChange={setInTabs} />
      <TabChips
        label="Среда:"
        role="env-chips"
        single
        tabs={scopeEnvs}
        value={picked}
        onChange={([id]) => setInEnv(id ? envKey(scopeEnvs.find((v) => v.id === id)!) : null)}
        extra={envExtra}
      />
    </form>
  )
}
