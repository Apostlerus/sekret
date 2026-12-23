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
import { CLEAR_AFTER_OPTIONS, clearAfterSeconds, LOCK_AFTER_OPTIONS, lockAfterMinutes, setClearAfterSeconds, setLockAfterMinutes } from '@/shared/lib'
import { Button, Checkbox, Dialog, Heading, IconButton, Select, SettingsIcon, Tabs, Text } from '@/shared/ui'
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
          Настройки
        </Button>
      ) : (
        <IconButton label="Настройки" onClick={() => setOpen(true)} data-role="settings">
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
    { value: 'look', label: 'Вид' },
    { value: 'safety', label: 'Безопасность' },
    { value: 'keys', label: 'Клавиши' },
    ...(unlocked ? [{ value: 'devices' as const, label: 'Устройства' }] : []),
    ...(admin ? [{ value: 'admin' as const, label: 'Админ' }] : []),
    { value: 'about', label: 'О программе' }
  ]
  const [version, setVersion] = useState<string>()
  useEffect(() => {
    api.updateStatus().then(
      (u) => setVersion(u.current),
      () => {}
    )
  }, [])
  return (
    <Dialog title="Настройки" onClose={onClose} wide>
      <Tabs label="Разделы настроек" value={tab} onChange={setTab} tabs={tabs} />
      <div className={s.panel}>
        {tab === 'look' && (
          <>
            <Section title="Скин">
              <SkinPicker />
            </Section>
            <CloseToTray />
          </>
        )}
        {tab === 'safety' && (
          <>
            <Section title="Блокировка" hint="После простоя сундук запирается, нужен пин-код">
              <LockAfter />
            </Section>
            <Section title="Буфер обмена" hint="Скопированный пароль стирается сам">
              <ClearAfter />
            </Section>
            {unlocked && (
              <Section title="Пин-код" hint="Только для этого устройства">
                <ChangePin />
                <DeviceNote />
              </Section>
            )}
          </>
        )}
        {tab === 'keys' && (
          <Section title="Клавиши">
            <Hotkeys />
          </Section>
        )}
        {tab === 'devices' && (
          <>
            <Section title="Мои устройства" hint="Личные записи на всех ваших компьютерах">
              <OwnDevices />
            </Section>
            <Section title="Копия и перенос" hint="На случай, если компьютер сломается">
              <Text tone="muted" size="s">
                Копия — зашифрованный файл с записями, она открывается на любом компьютере. Личные записи есть только на ваших устройствах: если устройство
                одно, без копии их не вернуть.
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
          <Section title="Секретница" hint={version && `версия ${version}`}>
            <Text tone="muted" size="s">
              Обновления приходят с GitHub: программа проверяет их раз в 15 минут, ставятся по кнопке «Обновить» над списком.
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
        <Section title="Права админа" hint="У каждого сундука свои лист и срок">
          {pick}
        </Section>
      )}
      <Section title="Лист восстановления" hint="На случай, если компьютер сломается">
        <RecoverySheet key={vault.scope} vault={vault} />
      </Section>
      <Section title="Передача прав админа" hint="На случай, если вы пропадёте">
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
          ? `Есть версия ${u.version}: кнопка «Обновить» над списком`
          : u.state === 'off'
            ? 'В этом экземпляре обновления выключены'
            : u.state === 'loading' || u.state === 'installing'
              ? 'Обновление уже ставится'
              : u.checkError
                ? 'Не получилось проверить: нет связи с GitHub'
                : 'Новее версии нет'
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
        {busy ? 'Проверяем…' : 'Проверить обновления'}
      </Button>
      {result && (
        <Text size="s" data-role="check-result">
          {result}
        </Text>
      )}
    </div>
  )
}

const minutes = (n: number) => (n === 1 ? '1 минуту' : `${n} минут`)

function LockAfter() {
  const [value, setValue] = useState(lockAfterMinutes())
  return (
    <div className={s.row}>
      <Text>Блокировать через</Text>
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
    <Section title="Закрытие окна">
      <Checkbox name="tray" checked={on} onChange={(e) => change(e.target.checked)} label="Крестик убирает в трей" />
      <Text tone="muted" size="s" data-role="tray-note">
        {on
          ? 'Секретница запирается и остаётся у часов, записи продолжают приходить. Вернуть окно — щелчок по значку, закрыть совсем — «Выход» в его меню.'
          : 'Крестик закрывает программу совсем.'}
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
      <Text>Стирать через</Text>
      <Select
        name="clearAfter"
        value={String(value)}
        onChange={(e) => {
          const n = Number(e.target.value)
          setClearAfterSeconds(n)
          setValue(n)
        }}
        options={CLEAR_AFTER_OPTIONS.map((o) => ({ value: String(o.seconds), label: o.label }))}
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
        ? 'Второй ключ лежит в хранилище ключей системы: скопированную папку без этого компьютера не открыть, даже зная пин-код.'
        : 'Хранилища ключей в системе не нашлось, от подбора по копии файлов защищает только пин-код. Возьмите не меньше 8 случайных букв и цифр.'}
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
