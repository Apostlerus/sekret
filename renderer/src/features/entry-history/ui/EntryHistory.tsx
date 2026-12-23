import { useEffect, useState, type ReactNode } from 'react'
import { changes, entryName, when } from '@/entities/entry'
import { useVault } from '@/entities/vault'
import { api, type Entry, type EntryVersion } from '@/shared/api'
import { t } from '@/shared/i18n'
import { Banner, Button, Dialog, RestoreIcon, Text, useToast } from '@/shared/ui'
import s from './EntryHistory.module.css'

const author = (v: Pick<Entry, 'who' | 'by'>) => v.who || t('устройство ') + v.by

// «версия 7 · Иван» в строке записи: по щелчку открывает историю. show — содержимое версии (пароль под точками,
// копирование щелчком), его собирает доска; mayWrite — можно ли возвращать версии
export function HistoryButton({ entry, mayWrite, show }: { entry: Entry; mayWrite: boolean; show: (v: EntryVersion) => ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={s.link} title={t('История записи')} onClick={() => setOpen(true)} data-role="history">
        {t('версия {version} · {who}', { version: entry.version, who: entry.who || entry.by })}
      </button>
      {open && <HistoryDialog entry={entry} mayWrite={mayWrite} show={show} onClose={() => setOpen(false)} />}
    </>
  )
}

// «две правки сразу» у записи, которую двое изменили одновременно: сохранилась одна, другая — в истории
export function ClashMark({ entry, mayWrite, show }: { entry: Entry; mayWrite: boolean; show: (v: EntryVersion) => ReactNode }) {
  const [open, setOpen] = useState(false)
  // Диалог живёт и после того, как отметку сняли: закрывает его человек
  if (!entry.lost?.length && !open) return null
  return (
    <>
      {!!entry.lost?.length && (
        <button type="button" className={s.clash} title={t('Одна правка перекрыла другую. Посмотреть обе')} onClick={() => setOpen(true)} data-role="clash">
          {t('две правки сразу')}
        </button>
      )}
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

  const lost = entry.lost ?? []
  const keep = async () => {
    setBusy(true)
    try {
      await api.clashDone(
        entry,
        lost.map((x) => x.edit)
      )
      await refresh()
      toast(t('Отметка снята'))
    } catch (e) {
      toast(String(e))
    } finally {
      setBusy(false)
    }
  }
  const back = async (v: EntryVersion) => {
    setBusy(true)
    try {
      await api.putBack(entry, v.version)
      await refresh()
      setOpened(null)
      toast(t('Вернули версию ') + v.version)
    } catch (e) {
      toast(String(e))
    } finally {
      setBusy(false)
    }
  }

  const first = versions?.at(-1)
  return (
    <Dialog title={t('История: ') + entryName(entry)} onClose={onClose} wide>
      {lost.length > 0 && (
        <Banner
          tone="danger"
          title={t('Запись меняли одновременно')}
          action={
            mayWrite && (
              <Button disabled={busy} onClick={keep} data-role="clash-keep">
                {t('Оставить как есть')}
              </Button>
            )
          }
        >
          <Text size="s" data-role="clash-note">
            {t(
              'Действует версия {version} ({who}). Она перекрыла {lost}. Откройте обе и сравните: нужную верните, а если важны обе правки, перенесите недостающее через «Изменить» и снимите отметку здесь.',
              {
                version: entry.version,
                who: author(entry),
                lost: lost.map((x) => t('версию {version} ({who})', { version: x.version, who: x.who })).join(', ')
              }
            )}
          </Text>
        </Banner>
      )}
      <div className={s.list} data-role="history-list">
        {versions?.map((v, i) => {
          const what = changes(v, versions[i + 1])
          const created = i === versions.length - 1
          return (
            <div key={v.version} className={s.version} data-version={v.version}>
              <div className={s.head}>
                <div className={s.what}>
                  <Text>
                    {i === 0 ? t('Версия {version}, нынешняя', { version: v.version }) : t('Версия {version}', { version: v.version })}
                    {lost.some((x) => x.version === v.version) && <Text tone="danger">{t(' · перекрыта')}</Text>}
                  </Text>
                  <Text tone="muted" size="s" data-role="history-what">
                    {author(v)}, {when(v.at)}
                    {v.back
                      ? t(' · возврат версии {back}', { back: v.back })
                      : what.length > 0
                        ? ' · ' + what.join(', ')
                        : created && v.version === 1
                          ? t(' · создана')
                          : ''}
                  </Text>
                </div>
                <div className={s.actions}>
                  <Button size="s" variant="ghost" onClick={() => setOpened(opened === v.version ? null : v.version)} data-role="history-show">
                    {opened === v.version ? t('Свернуть') : t('Открыть')}
                  </Button>
                  {i > 0 && mayWrite && (
                    <Button size="s" icon={<RestoreIcon />} disabled={busy} onClick={() => back(v)} data-role="history-back">
                      {t('Вернуть эту версию')}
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
        {t('{text}Возврат создаёт новую версию, остальные остаются на месте. Историю видят все, кто видит запись.', {
          text: first && first.version > 1 ? t('Более ранних версий нет: история хранится с версии Секретницы 0.0.20. ') : ''
        })}
      </Text>
    </Dialog>
  )
}
