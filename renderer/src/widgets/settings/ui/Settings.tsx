import { useEffect, useState, type ReactNode } from 'react'
import { ChangePin } from '@/features/change-pin'
import { HandoverTerm } from '@/features/handover'
import { OwnDevices } from '@/features/own-devices'
import { RecoverySheet } from '@/features/recovery-sheet'
import { ExportCopy, ImportFileButton } from '@/features/transfer'
import { SkinPicker } from '@/features/switch-skin'
import { isAdmin } from '@/entities/member'
import { usePickVault } from '@/entities/vault'
import { api } from '@/shared/api'
import { currentLang, LANGS, plural, t, setLang, type Lang } from '@/shared/i18n'
import { CLEAR_AFTER_OPTIONS, clearAfterSeconds, LOCK_AFTER_OPTIONS, lockAfterMinutes, setClearAfterSeconds, setLockAfterMinutes } from '@/shared/lib'
import { Button, Checkbox, Dialog, festiveAllowed, Heading, IconButton, season, Select, setFestiveAllowed, SettingsIcon, Tabs, Text } from '@/shared/ui'
import { Hotkeys } from './Hotkeys'
import s from './Settings.module.css'

// Кнопка-шестерёнка и окно «Настройки», по вкладкам.
// Настройки этого устройства: в сундук и на другие устройства не уходят
// labeled — кнопка с подписью (шапка), без неё — только значок (экран входа)
// unlocked — сундук открыт пин-кодом: только тогда можно сменить пин-код; admin — человек админ хотя бы одного сундука
export function SettingsButton({ labeled = false, unlocked = false, admin = false }: { labeled?: boolean; unlocked?: boolean; admin?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      {labeled ? (
        <Button icon={<SettingsIcon />} onClick={() => setOpen(true)} data-role="settings">
          {t('Настройки')}
        </Button>
      ) : (
        <IconButton label={t('Настройки')} onClick={() => setOpen(true)} data-role="settings">
          <SettingsIcon />
        </IconButton>
      )}
      {open && <SettingsDialog unlocked={unlocked} admin={admin} onClose={() => setOpen(false)} />}
    </>
  )
}

type SettingsTab = 'look' | 'safety' | 'keys' | 'devices' | 'admin' | 'about'

function SettingsDialog({ unlocked, admin, onClose }: { unlocked: boolean; admin: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<SettingsTab>('look')
  const tabs: { value: SettingsTab; label: string }[] = [
    { value: 'look', label: t('Вид') },
    { value: 'safety', label: t('Безопасность') },
    { value: 'keys', label: t('Клавиши') },
    ...(unlocked ? [{ value: 'devices' as const, label: t('Устройства') }] : []),
    ...(admin ? [{ value: 'admin' as const, label: t('Админ') }] : []),
    { value: 'about', label: t('О программе') }
  ]
  const [version, setVersion] = useState<string>()
  useEffect(() => {
    api.updateStatus().then(
      (u) => setVersion(u.current),
      () => {}
    )
  }, [])
  return (
    <Dialog title={t('Настройки')} onClose={onClose} wide>
      <Tabs label={t('Разделы настроек')} value={tab} onChange={setTab} tabs={tabs} />
      <div className={s.panel}>
        {tab === 'look' && (
          <>
            <Language />
            <Section title={t('Скин')}>
              <SkinPicker />
            </Section>
            <NewYear />
            <CloseToTray />
          </>
        )}
        {tab === 'safety' && (
          <>
            <Section title={t('Блокировка')} hint={t('После простоя сундук запирается, нужен пин-код')}>
              <LockAfter />
            </Section>
            <Section title={t('Буфер обмена')} hint={t('Скопированный пароль стирается сам')}>
              <ClearAfter />
            </Section>
            {unlocked && (
              <Section title={t('Пин-код')} hint={t('Только для этого устройства')}>
                <ChangePin />
                <DeviceNote />
              </Section>
            )}
          </>
        )}
        {tab === 'keys' && (
          <Section title={t('Клавиши')}>
            <Hotkeys />
          </Section>
        )}
        {tab === 'devices' && (
          <>
            <Section title={t('Мои устройства')} hint={t('Личные записи на всех ваших компьютерах')}>
              <OwnDevices />
            </Section>
            <Section title={t('Копия и перенос')} hint={t('На случай, если компьютер сломается')}>
              <Text tone="muted" size="s">
                {t(
                  'Копия — зашифрованный файл с записями, она открывается на любом компьютере. Личные записи есть только на ваших устройствах: если устройство одно, без копии их не вернуть.'
                )}
              </Text>
              <div className={s.row}>
                <ExportCopy />
                <ImportFileButton />
              </div>
            </Section>
          </>
        )}
        {tab === 'admin' && <AdminSections />}
        {tab === 'about' && (
          <Section title={t('Секретница')} hint={version && t('версия {version}', { version })}>
            <Text tone="muted" size="s">
              {t('Обновления приходят с GitHub: программа проверяет их раз в 15 минут, ставятся по кнопке «Обновить» над списком.')}
            </Text>
            <CheckUpdates />
          </Section>
        )}
      </div>
    </Dialog>
  )
}

// Только у админа сундука: лист восстановления и срок передачи прав
function AdminSections() {
  const { vault, pick } = usePickVault((v) => isAdmin(v.role))
  if (!vault) return null
  return (
    <>
      {pick && (
        <Section title={t('Права админа')} hint={t('У каждого сундука свои лист и срок')}>
          {pick}
        </Section>
      )}
      <Section title={t('Лист восстановления')} hint={t('На случай, если компьютер сломается')}>
        <RecoverySheet key={vault.scope} vault={vault} />
      </Section>
      <Section title={t('Передача прав админа')} hint={t('На случай, если вы пропадёте')}>
        <HandoverTerm vault={vault} />
      </Section>
    </>
  )
}

// «Проверить обновления»: не ждать проверки по таймеру. Нашлась версия — плашка «Обновить» над списком
function CheckUpdates() {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState('')
  const check = async () => {
    setBusy(true)
    setResult('')
    try {
      const u = await api.updateCheck()
      setResult(
        u.state === 'available'
          ? t('Есть версия {version}: кнопка «Обновить» над списком', { version: u.version })
          : u.state === 'off'
            ? t('В этом экземпляре обновления выключены')
            : u.state === 'loading' || u.state === 'installing'
              ? t('Обновление уже ставится')
              : u.checkError
                ? t('Не получилось проверить: нет связи с GitHub')
                : t('Новее версии нет')
      )
    } catch (e) {
      setResult(String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className={s.row}>
      <Button disabled={busy} onClick={check} data-role="check-updates">
        {busy ? t('Проверяем…') : t('Проверить обновления')}
      </Button>
      {result && (
        <Text size="s" data-role="check-result">
          {result}
        </Text>
      )}
    </div>
  )
}

const minutes = (n: number) => plural(n, 'минуту', 'минуты', 'минут')

function Language() {
  return (
    <div className={s.row}>
      <Heading level={3}>{t('Язык · Language')}</Heading>
      <Select
        name="lang"
        value={currentLang()}
        onChange={(e) => setLang(e.target.value as Lang)}
        options={LANGS.map((l) => ({ value: l.id, label: l.title }))}
      />
    </div>
  )
}

function LockAfter() {
  const [value, setValue] = useState(lockAfterMinutes())
  return (
    <div className={s.row}>
      <Text>{t('Блокировать через')}</Text>
      <Select
        name="lockAfter"
        value={String(value)}
        onChange={(e) => {
          const n = Number(e.target.value)
          setLockAfterMinutes(n)
          setValue(n)
        }}
        options={LOCK_AFTER_OPTIONS.map((n) => ({ value: String(n), label: minutes(n) }))}
      />
    </div>
  )
}

// Раздел «Новый год»: выключатель украшения. Вне сезона выключать нечего, раздела нет
function NewYear() {
  const [on, setOn] = useState(festiveAllowed)
  if (!season()) return null
  return (
    <Section title={t('Новый год')}>
      <Checkbox
        name="festive"
        checked={on}
        onChange={(e) => {
          setFestiveAllowed(e.target.checked)
          setOn(e.target.checked)
        }}
        label={t('Гирлянда и снег')}
      />
      <Text tone="muted" size="s">
        {t('Сами появляются 23 декабря и пропадают 10 января.')}
      </Text>
    </Section>
  )
}

// Раздел «Крестик»: убирать окно в трей или закрывать программу. Нет трея в системе — нет и раздела
function CloseToTray() {
  const [on, setOn] = useState<boolean>()
  const [error, setError] = useState('')
  useEffect(() => {
    api.trayStatus().then(
      (t) => t.can && setOn(t.on),
      () => {}
    )
  }, [])
  if (on === undefined) return null
  const change = async (next: boolean) => {
    setError('')
    setOn(next)
    try {
      await api.traySet(next)
    } catch (e) {
      setOn(!next)
      setError(String(e))
    }
  }
  return (
    <Section title={t('Закрытие окна')}>
      <Checkbox name="tray" checked={on} onChange={(e) => change(e.target.checked)} label={t('Крестик убирает в трей')} />
      <Text tone="muted" size="s" data-role="tray-note">
        {on
          ? t('Секретница запирается и остаётся у часов, записи продолжают приходить. Вернуть окно — щелчок по значку, закрыть совсем — «Выход» в его меню.')
          : t('Крестик закрывает программу совсем.')}
      </Text>
      {error && (
        <Text tone="danger" size="s">
          {error}
        </Text>
      )}
    </Section>
  )
}

function ClearAfter() {
  const [value, setValue] = useState(clearAfterSeconds())
  return (
    <div className={s.row}>
      <Text>{t('Стирать через')}</Text>
      <Select
        name="clearAfter"
        value={String(value)}
        onChange={(e) => {
          const n = Number(e.target.value)
          setClearAfterSeconds(n)
          setValue(n)
        }}
        options={CLEAR_AFTER_OPTIONS.map((o) => ({ value: String(o.seconds), label: t(o.label) }))}
      />
    </div>
  )
}

// От чего защищает пин-код на этом устройстве: есть ли рядом ключ из хранилища ключей системы
function DeviceNote() {
  const [bound, setBound] = useState<boolean>()
  useEffect(() => {
    api.status().then(
      (st) => setBound(st.device),
      () => {}
    )
  }, [])
  if (bound === undefined) return null
  return (
    <Text tone="muted" size="s" data-role="device-note">
      {bound
        ? t('Второй ключ лежит в хранилище ключей системы: скопированную папку без этого компьютера не открыть, даже зная пин-код.')
        : t('Хранилища ключей в системе не нашлось, от подбора по копии файлов защищает только пин-код. Возьмите не меньше 8 случайных букв и цифр.')}
    </Text>
  )
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className={s.section}>
      <div className={s.head}>
        <Heading level={3}>{title}</Heading>
        {hint && (
          <Text tone="muted" size="s">
            {hint}
          </Text>
        )}
      </div>
      {children}
    </section>
  )
}
