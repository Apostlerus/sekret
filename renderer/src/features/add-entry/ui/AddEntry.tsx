import { useEffect, useState } from 'react'
import { canWrite } from '@/entities/member'
import { customTab, isVaultTab, envKey, FieldsEditor, filledFields, PasswordField, TabChips, type ScopeFilter } from '@/entities/entry'
import { useVault } from '@/entities/vault'
import { api, type Field, type Scope } from '@/shared/api'
import { Button, Dialog, DialogActions, Input, PlusIcon, Select, Text, useToast } from '@/shared/ui'
import s from './AddEntry.module.css'

const empty = { site: '', login: '', password: '', note: '' }

// Новая запись. По умолчанию туда, где открыта вкладка; со вкладки «Все» — в первый сундук, куда можно писать.
// Где «только просмотр», того сундука в списке нет
// env — среда, выбранная фильтром: новая запись получает её. Сразу видно главное, остальное — под «Ещё»
export function AddEntry({ tab, env = null, onClose }: { tab: ScopeFilter; env?: string | null; onClose: () => void }) {
  const { refresh, tabs, envs, vaults } = useVault()
  const places = [...vaults.filter((v) => canWrite(v.role)).map((v) => ({ value: v.scope, label: v.label })), { value: 'personal', label: 'Личное' }]
  // Со своей вкладки запись ложится в неё (и в её сундук — общий или личный)
  const custom = customTab(tab)
  const toast = useToast()
  const [form, setForm] = useState(empty)
  // Свои поля сверх логина и пароля: токен, ключ API
  const [fields, setFields] = useState<Field[]>([])
  const initial = (): Scope => {
    const here = custom ? custom.scope : isVaultTab(tab) ? tab : places[0].value
    return places.some((p) => p.value === here) ? here : 'personal'
  }
  const [chosen, setScope] = useState<Scope>(initial)
  // Из сундука отозвали, пока форма открыта
  const scope = places.some((p) => p.value === chosen) ? chosen : 'personal'
  const initialTabs = () => (custom && custom.scope === initial() ? [custom.id] : [])
  const [inTabs, setInTabs] = useState<string[]>(initialTabs)
  // Среду помним по названию: у общих и личных записей среды свои
  const [inEnv, setInEnv] = useState<string | null>(env)
  const scopeEnvs = envs.filter((v) => v.scope === scope)
  const picked = scopeEnvs.filter((v) => envKey(v) === inEnv).map((v) => v.id)
  const [more, setMore] = useState(false)

  useEffect(() => {
    setScope(initial())
    setInTabs(initialTabs())
  }, [tab, places.map((p) => p.value).join()])

  useEffect(() => setInEnv(env), [env])

  const set = (key: keyof typeof empty) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  return (
    <Dialog title="Новая запись" onClose={onClose}>
      <form
        className={s.root}
        data-role="add"
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            await api.put({ scope, ...form, fields: filledFields(fields), tabs: [...inTabs, ...picked] })
            await refresh()
            toast('Добавлено: ' + form.site)
            onClose()
          } catch (err) {
            toast(String(err))
          }
        }}
      >
        <Input autoFocus name="site" placeholder="Сайт или куда: host:22, Wi-Fi" required value={form.site} onChange={set('site')} />
        <Input name="login" placeholder="Логин" value={form.login} onChange={set('login')} />
        <PasswordField
          onPick={(password) => setForm({ ...form, password })}
          name="password"
          placeholder="Пароль"
          value={form.password}
          onChange={set('password')}
        />
        <label className={s.place}>
          <Text tone="muted">Кто увидит</Text>
          <Select
            name="scope"
            value={scope}
            onChange={(e) => {
              setScope(e.target.value as Scope)
              setInTabs([])
            }}
            options={places.map((p) => ({ ...p, label: p.value === 'personal' ? 'Только я' : `Участники «${p.label}»` }))}
          />
        </label>
        {more ? (
          <>
            <Input name="note" placeholder="Комментарий" value={form.note} onChange={set('note')} />
            <FieldsEditor fields={fields} onChange={setFields} />
            <TabChips tabs={tabs.filter((t) => t.scope === scope)} value={inTabs} onChange={setInTabs} />
            <TabChips
              label="Среда:"
              role="env-chips"
              single
              tabs={scopeEnvs}
              value={picked}
              onChange={([id]) => setInEnv(id ? envKey(scopeEnvs.find((v) => v.id === id)!) : null)}
            />
          </>
        ) : (
          <Button variant="ghost" size="s" className={s.more} onClick={() => setMore(true)} data-role="add-more">
            Ещё: комментарий, код 2FA, свои поля, метки
          </Button>
        )}
        <DialogActions>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button type="submit" variant="primary" icon={<PlusIcon />} disabled={!form.site.trim()}>
            Добавить
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
