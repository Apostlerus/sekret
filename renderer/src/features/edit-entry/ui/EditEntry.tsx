import { useState } from 'react'
import { entryName, entryNote, FieldsEditor, filledFields, PasswordField, TabChips } from '@/entities/entry'
import { useVault } from '@/entities/vault'
import { api, type Entry, type Field as EntryField } from '@/shared/api'
import { Banner, Button, Dialog, DialogActions, Field, Input, KeyIcon, Text, useToast } from '@/shared/ui'
import s from './EditEntry.module.css'

// Что показать в форме: у старой записи без сайта название становится сайтом, иначе — комментарием
const toForm = (e: Entry) => ({
  site: e.site || e.title,
  login: e.login,
  password: e.password,
  note: e.site ? entryNote(e) : e.note
})

// «Изменить»: сайт, логин, пароль, комментарий и свои поля записи. Прежние значения остаются в истории
export function EditEntry({ entry }: { entry: Entry }) {
  const { refresh, tabs, envs } = useVault()
  // Метка записи одна на вкладки и среды: в форме они порознь
  const isEnv = (id: string) => envs.some((v) => v.scope === entry.scope && v.id === id)
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(() => toForm(entry))
  const [fields, setFields] = useState<EntryField[]>(entry.fields)
  const [inTabs, setInTabs] = useState<string[]>(entry.tabs || [])

  // Какую правку видели, открывая форму: ядро поймёт, если тем временем сохранил кто-то ещё
  const [seen, setSeen] = useState(entry.edit)

  const start = () => {
    setSeen(entry.edit)
    setForm(toForm(entry))
    setFields(entry.fields)
    setInTabs(entry.tabs || [])
    setOpen(true)
  }
  const set = (key: keyof ReturnType<typeof toForm>) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  return (
    <>
      <Button size="s" variant="ghost" icon={<KeyIcon />} onClick={start} data-role="change">
        Изменить
      </Button>
      {open && (
        <Dialog title={'Изменить: ' + entryName(entry)} onClose={() => setOpen(false)} wide>
          <Text tone="muted" size="s">
            Прежние значения останутся в истории записи.
          </Text>
          {entry.edit !== seen && (
            <Banner
              tone="danger"
              title={`Запись изменили, пока форма открыта: ${entry.who || 'кто-то ещё'}`}
              action={
                <Button onClick={start} data-role="edit-reload">
                  Взять новую
                </Button>
              }
            >
              <Text size="s" data-role="edit-stale">
                «Взять новую» покажет свежую запись, ваши изменения в форме пропадут. Если сохранить так, чужая правка уйдёт в историю.
              </Text>
            </Banner>
          )}
          <form
            className={s.form}
            onSubmit={async (e) => {
              e.preventDefault()
              try {
                await api.put({
                  id: entry.id,
                  scope: entry.scope,
                  title: '',
                  ...form,
                  fields: filledFields(fields),
                  tabs: inTabs,
                  over: seen
                })
                setOpen(false)
                await refresh()
              } catch (err) {
                toast(String(err))
              }
            }}
          >
            <Field label="Сайт">
              <Input name="site" placeholder="example.com, host:22, Wi-Fi" required value={form.site} onChange={set('site')} />
            </Field>
            <Field label="Логин">
              <Input name="login" value={form.login} onChange={set('login')} />
            </Field>
            <Field label="Пароль">
              <PasswordField onPick={(password) => setForm({ ...form, password })} autoFocus name="password" value={form.password} onChange={set('password')} />
            </Field>
            <Field label="Комментарий">
              <Input name="note" value={form.note} onChange={set('note')} />
            </Field>
            <FieldsEditor fields={fields} onChange={setFields} />
            <TabChips tabs={tabs.filter((t) => t.scope === entry.scope)} value={inTabs} onChange={setInTabs} />
            <TabChips
              label="Среда:"
              role="env-chips"
              single
              tabs={envs.filter((v) => v.scope === entry.scope)}
              value={inTabs.filter(isEnv)}
              onChange={(ids) => setInTabs([...inTabs.filter((id) => !isEnv(id)), ...ids])}
            />
            <DialogActions>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Отмена
              </Button>
              <Button type="submit" variant="primary" disabled={!form.site.trim()} data-role="save">
                Сохранить
              </Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </>
  )
}
