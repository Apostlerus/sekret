import { useEffect, useState, type ReactNode } from 'react'
import { changes, entryName, when } from '@/entities/entry'
import { useVault } from '@/entities/vault'
import { api, type Entry, type EntryVersion } from '@/shared/api'
import { Button, Dialog, RestoreIcon, Text, useToast } from '@/shared/ui'
import s from './EntryHistory.module.css'

const author = (v: Pick<Entry, 'who' | 'by'>) => v.who || 'устройство ' + v.by

// «версия 7 · Иван» в строке записи: по щелчку открывает историю. show — содержимое версии (пароль под точками,
// копирование щелчком), его собирает доска; mayWrite — можно ли возвращать версии
export function HistoryButton({ entry, mayWrite, show }: { entry: Entry; mayWrite: boolean; show: (v: EntryVersion) => ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={s.link} title="История записи" onClick={() => setOpen(true)} data-role="history">
        версия {entry.version} · {entry.who || entry.by}
      </button>
      {open && <HistoryDialog entry={entry} mayWrite={mayWrite} show={show} onClose={() => setOpen(false)} />}
    </>
  )
}

function HistoryDialog({ entry, mayWrite, show, onClose }: { entry: Entry; mayWrite: boolean; show: (v: EntryVersion) => ReactNode; onClose: () => void }) {
  const { refresh } = useVault()
  const toast = useToast()
  const [versions, setVersions] = useState<EntryVersion[] | null>(null)
  const [opened, setOpened] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)

  // entry.version меняется и от чужой правки: открытая история дополнится сама
  useEffect(() => {
    api.history(entry).then(setVersions, (e) => toast(String(e)))
  }, [entry.id, entry.scope, entry.version, toast])

  const back = async (v: EntryVersion) => {
    setBusy(true)
    try {
      await api.putBack(entry, v.version)
      await refresh()
      setOpened(null)
      toast('Вернули версию ' + v.version)
    } catch (e) {
      toast(String(e))
    } finally {
      setBusy(false)
    }
  }

  const first = versions?.at(-1)
  return (
    <Dialog title={'История: ' + entryName(entry)} onClose={onClose} wide>
      <div className={s.list} data-role="history-list">
        {versions?.map((v, i) => {
          const what = changes(v, versions[i + 1])
          const created = i === versions.length - 1
          return (
            <div key={v.version} className={s.version} data-version={v.version}>
              <div className={s.head}>
                <div className={s.what}>
                  <Text>
                    Версия {v.version}
                    {i === 0 ? ', нынешняя' : ''}
                  </Text>
                  <Text tone="muted" size="s" data-role="history-what">
                    {author(v)}, {when(v.at)}
                    {v.back ? ` · возврат версии ${v.back}` : what.length > 0 ? ' · ' + what.join(', ') : created && v.version === 1 ? ' · создана' : ''}
                  </Text>
                </div>
                <div className={s.actions}>
                  <Button size="s" variant="ghost" onClick={() => setOpened(opened === v.version ? null : v.version)} data-role="history-show">
                    {opened === v.version ? 'Свернуть' : 'Открыть'}
                  </Button>
                  {i > 0 && mayWrite && (
                    <Button size="s" icon={<RestoreIcon />} disabled={busy} onClick={() => back(v)} data-role="history-back">
                      Вернуть эту версию
                    </Button>
                  )}
                </div>
              </div>
              {opened === v.version && <div className={s.body}>{show(v)}</div>}
            </div>
          )
        })}
      </div>
      <Text tone="muted" size="s">
        {first && first.version > 1 ? 'Более ранних версий нет: история хранится с версии Секретницы 0.0.20. ' : ''}
        Возврат создаёт новую версию, остальные остаются на месте. Историю видят все, кто видит запись.
      </Text>
    </Dialog>
  )
}
