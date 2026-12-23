import { useRef, useState } from 'react'
import { canWrite } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { api, type ImportFile, type ImportItem, type Scope } from '@/shared/api'
import { locale, plural, t } from '@/shared/i18n'
import { useHoldLock } from '@/shared/lib'
import { Button, Checkbox, Dialog, DialogActions, PasswordInput, RestoreIcon, Select, Text, useToast } from '@/shared/ui'
import s from './Transfer.module.css'

const MAX_BYTES = 20 * 1024 * 1024
const records = (n: number) => plural(n, 'запись', 'записи', 'записей')

// Выгрузки бывают в UTF-8 и, из старых программ и Excel, в кодировке Windows
async function readText(file: File) {
  const bytes = await file.arrayBuffer()
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1251').decode(bytes)
  }
}

// «Загрузить из файла»: наша копия или CSV из браузера и других менеджеров
export function ImportFileButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button icon={<RestoreIcon />} onClick={() => setOpen(true)} data-role="import">
        {t('Загрузить из файла')}
      </Button>
      {open && (
        <ImportDialog
          onClose={() => {
            setOpen(false)
            void api.importDrop().catch(() => {})
          }}
        />
      )}
    </>
  )
}

function ImportDialog({ onClose }: { onClose: () => void }) {
  useHoldLock()
  const picker = useRef<HTMLInputElement>(null)
  // Копия под паролем: текст файла ждёт, пока его введут
  const [locked, setLocked] = useState<string | null>(null)
  const [password, setPassword] = useState('')
  const [file, setFile] = useState<ImportFile | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const read = async (text: string, pass?: string) => {
    setBusy(true)
    setError('')
    try {
      const res = await api.importRead(text, pass)
      if ('needPassword' in res) return setLocked(text)
      setLocked(null)
      setFile(res)
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }

  if (file) return <ChooseEntries file={file} onClose={onClose} />

  return (
    <Dialog title={t('Загрузить из файла')} onClose={onClose}>
      {locked === null ? (
        <>
          <Text>{t('Подойдёт копия Секретницы (.sekret) или CSV с паролями из другой программы:')}</Text>
          <Text size="s" tone="muted">
            {t(
              'Chrome, Яндекс Браузер, Edge, Firefox — «Экспорт паролей» в настройках паролей. Bitwarden — формат .csv. KeePass — KeePass CSV (1.x), KeePassXC — CSV. 1Password — CSV.'
            )}
          </Text>
          <input
            ref={picker}
            type="file"
            accept=".sekret,.csv,.txt"
            hidden
            data-role="import-file"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              if (f.size > MAX_BYTES) return setError(t('Файл больше 20 МБ: это не похоже на пароли'))
              await read(await readText(f))
            }}
          />
        </>
      ) : (
        <form
          className={s.column}
          data-role="import-password-form"
          onSubmit={(e) => {
            e.preventDefault()
            void read(locked, password)
          }}
        >
          <Text>{t('Это копия Секретницы. Введите пароль, с которым её сохраняли.')}</Text>
          <PasswordInput autoFocus name="copyPassword" placeholder={t('Пароль копии')} value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="submit" hidden disabled={busy || !password} />
        </form>
      )}
      {error && (
        <Text size="s" tone="danger" data-role="import-error">
          {error}
        </Text>
      )}
      <DialogActions>
        <Button variant="ghost" onClick={onClose}>
          {t('Отмена')}
        </Button>
        {locked === null ? (
          <Button variant="primary" disabled={busy} onClick={() => picker.current?.click()} data-role="import-pick">
            {busy ? t('Читаем…') : t('Выбрать файл')}
          </Button>
        ) : (
          <Button variant="primary" disabled={busy || !password} onClick={() => void read(locked, password)} data-role="import-open">
            {busy ? t('Открываем…') : t('Открыть')}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}

// Что взять из файла. Уже имеющиеся записи не предлагаем; записи сундуков из копии отмечены, только если сундук здесь пуст
function ChooseEntries({ file, onClose }: { file: ImportFile; onClose: () => void }) {
  const { entries, vaults, refresh } = useVault()
  const places = vaults.filter((v) => canWrite(v.role))
  const toast = useToast()
  const copy = file.source === 'copy'
  const [scope, setScope] = useState<Scope>('personal')
  const target = (x: ImportItem) => (x.part === null ? null : file.parts[x.part].scope) ?? scope
  const fresh = (x: ImportItem) => !x.dup.includes(target(x))
  const [chosen, setChosen] = useState(() => {
    const empty = (to: Scope) => !entries.some((e) => e.scope === to && !e.trashed)
    return new Set(file.items.filter((x) => target(x) === 'personal' || empty(target(x))).map((x) => x.i))
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const items = file.items.filter(fresh)
  const picked = items.filter((x) => chosen.has(x.i))
  const dups = file.items.length - items.length
  const cut = picked.filter((x) => x.cut).length
  const partTitle = (p: ImportFile['parts'][number]) => (p.scope === 'personal' ? t('Личные') : p.title || t('Общие'))
  const groups = copy ? file.parts.map((p, part) => ({ part: part as number | null, title: partTitle(p) })) : [{ part: null, title: t('Все') }]
  // Сундука из копии здесь нет (или это CSV): куда класть, выбирает человек
  const homeless = items.some((x) => x.part === null || file.parts[x.part].scope === null)

  const toggle = (list: ImportItem[], on: boolean) => {
    const next = new Set(chosen)
    for (const x of list) {
      if (on) next.add(x.i)
      else next.delete(x.i)
    }
    setChosen(next)
  }

  const load = async () => {
    setBusy(true)
    setError('')
    try {
      const { count } = await api.importPut(
        picked.map((x) => x.i),
        scope
      )
      await refresh()
      toast(t('Загружено: {count}', { count: records(count) }))
      onClose()
    } catch (e) {
      setError(String(e))
      setBusy(false)
    }
  }

  return (
    <Dialog
      title={copy ? t('Копия от {date}', { date: new Date(file.at ?? 0).toLocaleDateString(locale()) }) : t('Из файла: {source}', { source: file.source })}
      onClose={() => !busy && onClose()}
      wide
    >
      <Text size="s" tone="muted" data-role="import-summary">
        {t('В файле {count}.{dups}{empty}', {
          count: records(file.items.length),
          dups: dups > 0 && t(' Уже есть: {dups}, их не предлагаем.', { dups }),
          empty: file.empty > 0 && t(' Пустых строк пропущено: {empty}.', { empty: file.empty })
        })}
      </Text>
      {homeless && (
        <div className={s.row}>
          <Text>{copy ? t('Сундуки, которых здесь нет, — куда') : t('Куда')}</Text>
          <Select
            name="importScope"
            value={scope}
            onChange={(e) => {
              const next = e.target.value as Scope
              setScope(next)
              // В сундук — только то, что отметят сами: в выгрузке браузера личные пароли лежат вперемешку с рабочими
              if (!copy) setChosen(new Set(next === 'personal' ? file.items.map((x) => x.i) : []))
            }}
            options={[
              { value: 'personal', label: t('Личное, видно только вам') },
              ...places.map((v) => ({
                value: v.scope,
                label: vaults.length > 1 ? t('«{label}», увидят его участники', { label: v.label }) : t('Общее, увидит вся команда')
              }))
            ]}
          />
        </div>
      )}
      {items.length > 0 ? (
        <>
          <div className={s.row}>
            {groups.map((g) => {
              const list = items.filter((x) => x.part === g.part)
              if (list.length === 0) return null
              const n = list.filter((x) => chosen.has(x.i)).length
              return (
                <Checkbox
                  key={g.part ?? 'csv'}
                  label={t('{title}: {n} из {count}', { title: g.title, n, count: list.length })}
                  data-role={'import-all-' + (g.part === null ? 'csv' : (file.parts[g.part].scope ?? 'part' + g.part))}
                  checked={n === list.length}
                  onChange={(e) => toggle(list, e.target.checked)}
                />
              )
            })}
          </div>
          <div className={s.list} data-role="import-list">
            {items.map((x) => (
              <Checkbox
                key={x.i}
                checked={chosen.has(x.i)}
                onChange={(e) => toggle([x], e.target.checked)}
                label={
                  <span className={s.item}>
                    {x.site || t('без сайта')}{' '}
                    <Text size="s" tone="muted">
                      {[x.login, x.note, x.part !== null && file.parts[x.part].scope !== 'personal' && partTitle(file.parts[x.part]).toLowerCase()]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </span>
                }
              />
            ))}
          </div>
        </>
      ) : (
        <Text data-role="import-nothing">{t('Новых записей в файле нет.')}</Text>
      )}
      {cut > 0 && (
        <Text size="s" tone="danger">
          {t('Слишком длинные, обрежутся до 10 000 знаков в поле и 32 полей: {cut}.', { cut })}
        </Text>
      )}
      {!copy && (
        <Text size="s" tone="danger">
          {t('После загрузки удалите файл CSV, и из корзины тоже: пароли в нём открытым текстом.')}
        </Text>
      )}
      {error && (
        <Text size="s" tone="danger" data-role="import-error">
          {error}
        </Text>
      )}
      <DialogActions>
        <Button variant="ghost" disabled={busy} onClick={onClose}>
          {t('Отмена')}
        </Button>
        <Button variant="primary" disabled={busy || picked.length === 0} onClick={load} data-role="import-load">
          {busy ? t('Загружаем…') : t('Загрузить {count}', { count: picked.length })}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
