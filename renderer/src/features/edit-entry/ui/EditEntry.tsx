import { useState } from 'react'
import { entryName, entryNote, FieldsEditor, filledFields, LabelChips, PasswordField } from '@/entities/entry'
import { useVault } from '@/entities/vault'
import { api, type Entry, type Field as EntryField } from '@/shared/api'
import { t } from '@/shared/i18n'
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
  const { refresh, labels } = useVault()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(() => toForm(entry))
  const [fields, setFields] = useState<EntryField[]>(entry.fields)
  const [marks, setMarks] = useState<string[]>(entry.tabs || [])

  // Какую правку видели, открывая форму: ядро поймёт, если тем временем сохранил кто-то ещё
  const [seen, setSeen] = useState(entry.edit)

  const start = () => {
    setSeen(entry.edit)
    setForm(toForm(entry))
    setFields(entry.fields)
    setMarks(entry.tabs || [])
    setOpen(true)
  }
  const set = (key: keyof ReturnType<typeof toForm>) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  return (
    <>
      <Button size="s" variant="ghost" icon={<KeyIcon />} onClick={start} data-role="change">
        {t('Изменить')}
      </Button>
      {open && (
        <Dialog title={t('Изменить: ') + entryName(entry)} onClose={() => setOpen(false)} wide>
          <Text tone="muted" size="s">
            {t('Прежние значения останутся в истории записи.')}
          </Text>
          {entry.edit !== seen && (
            <Banner
              tone="danger"
              title={t('Запись изменили, пока форма открыта: {who}', { who: entry.who || t('кто-то ещё') })}
              action={
                <Button onClick={start} data-role="edit-reload">
                  {t('Взять новую')}
                </Button>
              }
            >
              <Text size="s" data-role="edit-stale">
                {t('«Взять новую» покажет свежую запись, ваши изменения в форме пропадут. Если сохранить так, чужая правка уйдёт в историю.')}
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
                  tabs: marks,
                  over: seen
                })
                setOpen(false)
                await refresh()
              } catch (err) {
                toast(String(err))
              }
            }}
          >
            <Field label={t('Сайт')}>
              <Input name="site" placeholder="example.com, host:22, Wi-Fi" required value={form.site} onChange={set('site')} />
            </Field>
            <Field label={t('Логин')}>
              <Input name="login" value={form.login} onChange={set('login')} />
            </Field>
            <Field label={t('Пароль')}>
              <PasswordField onPick={(password) => setForm({ ...form, password })} autoFocus name="password" value={form.password} onChange={set('password')} />
            </Field>
            <Field label={t('Комментарий')}>
              <Input name="note" value={form.note} onChange={set('note')} />
            </Field>
            <FieldsEditor fields={fields} onChange={setFields} />
            <LabelChips labels={labels.filter((l) => l.scope === entry.scope)} value={marks} onChange={setMarks} />
            <DialogActions>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                {t('Отмена')}
              </Button>
              <Button type="submit" variant="primary" disabled={!form.site.trim()} data-role="save">
                {t('Сохранить')}
              </Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </>
  )
}
