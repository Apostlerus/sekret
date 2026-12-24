import { useEffect, useState } from 'react'
import { canWrite } from '@/entities/member'
import { entryName, FieldsEditor, filledFields, isVaultTab, labelKey, LabelChips, labelsOf, PasswordField, type ScopeFilter } from '@/entities/entry'
import { useVault } from '@/entities/vault'
import { api, type Entry, type Field as EntryField, type Scope } from '@/shared/api'
import { t } from '@/shared/i18n'
import { Button, Dialog, DialogActions, Field, Input, PlusIcon, Select, useToast } from '@/shared/ui'
import s from './AddEntry.module.css'

const empty = { site: '', login: '', password: '', note: '' }

// Новая запись. По умолчанию туда, где открыта вкладка; со вкладки «Все» — в первый сундук, куда можно писать.
// Где «только просмотр», того сундука в списке нет
// mark — метка, до которой сужен список: новая запись получает её. Сразу видно главное, остальное — под «Ещё».
// like — «Сделать копию»: тот же сайт, логин, сундук и метки, а пароль впишут свой (у прода и стейджа он разный)
export function AddEntry({ tab, mark = '', like, onClose }: { tab: ScopeFilter; mark?: string; like?: Entry; onClose: () => void }) {
  const { refresh, labels, vaults } = useVault()
  const places = [...vaults.filter((v) => canWrite(v.role)).map((v) => ({ value: v.scope, label: v.label })), { value: 'personal', label: t('Личное') }]
  const toast = useToast()
  const [form, setForm] = useState(like ? { ...empty, site: like.site || like.title, login: like.login } : empty)
  // Свои поля сверх логина и пароля: токен, ключ API
  const [fields, setFields] = useState<EntryField[]>([])
  const initial = (): Scope => {
    // Метка есть не во всех сундуках: со вкладки «Все» запись ложится туда, где она есть
    const marked = places.find((p) => labels.some((l) => l.scope === p.value && labelKey(l) === mark))
    const here = like ? like.scope : isVaultTab(tab) ? tab : (marked ?? places[0]).value
    return places.some((p) => p.value === here) ? here : 'personal'
  }
  const [chosen, setScope] = useState<Scope>(initial)
  // Из сундука отозвали, пока форма открыта
  const scope = places.some((p) => p.value === chosen) ? chosen : 'personal'
  // Метки помним по названию: у каждого сундука и у личных записей они свои
  const [marks, setMarks] = useState<string[]>(like ? labelsOf(like, labels).map(labelKey) : mark ? [mark] : [])
  const here = labels.filter((l) => l.scope === scope)
  const picked = here.filter((l) => marks.includes(labelKey(l))).map((l) => l.id)
  // У копии чаще всего меняют метку: показываем их сразу
  const [more, setMore] = useState(marks.length > 0 && !!like)

  useEffect(() => setScope(initial()), [tab, places.map((p) => p.value).join()])

  const set = (key: keyof typeof empty) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  return (
    <Dialog title={like ? t('Копия: ') + entryName(like) : t('Новая запись')} onClose={onClose}>
      <form
        className={s.root}
        data-role="add"
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            await api.put({ scope, ...form, fields: filledFields(fields), tabs: picked })
            await refresh()
            toast(t('Добавлено: ') + form.site)
            onClose()
          } catch (err) {
            toast(String(err))
          }
        }}
      >
        <Field label={t('Сайт')}>
          <Input autoFocus={!like} name="site" placeholder="example.com, host:22, Wi-Fi" required value={form.site} onChange={set('site')} />
        </Field>
        <Field label={t('Логин')}>
          <Input name="login" value={form.login} onChange={set('login')} />
        </Field>
        <Field label={t('Пароль')}>
          <PasswordField
            autoFocus={!!like}
            onPick={(password) => setForm({ ...form, password })}
            name="password"
            value={form.password}
            onChange={set('password')}
          />
        </Field>
        <Field label={t('Кто увидит')}>
          <Select
            name="scope"
            value={scope}
            onChange={(e) => setScope(e.target.value as Scope)}
            options={places.map((p) => ({ ...p, label: p.value === 'personal' ? t('Только я') : t('Участники «{label}»', { label: p.label }) }))}
          />
        </Field>
        {more ? (
          <>
            <Field label={t('Комментарий')}>
              <Input name="note" value={form.note} onChange={set('note')} />
            </Field>
            <FieldsEditor fields={fields} onChange={setFields} />
            <LabelChips labels={here} value={picked} onChange={(ids) => setMarks(here.filter((l) => ids.includes(l.id)).map(labelKey))} />
          </>
        ) : (
          <Button variant="ghost" size="s" className={s.more} onClick={() => setMore(true)} data-role="add-more">
            {t('Ещё: комментарий, код 2FA, свои поля, метки')}
          </Button>
        )}
        <DialogActions>
          <Button variant="ghost" onClick={onClose}>
            {t('Отмена')}
          </Button>
          <Button type="submit" variant="primary" icon={<PlusIcon />} disabled={!form.site.trim()}>
            {t('Добавить')}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
