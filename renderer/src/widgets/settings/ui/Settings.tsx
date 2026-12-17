import { useEffect, useState, type ReactNode } from 'react'
import { SkinPicker } from '@/features/switch-skin'
import { api } from '@/shared/api'
import { LOCK_AFTER_OPTIONS, lockAfterMinutes, setLockAfterMinutes } from '@/shared/lib'
import { Button, Dialog, Heading, IconButton, Select, SettingsIcon, Text } from '@/shared/ui'
import s from './Settings.module.css'

// Кнопка-шестерёнка и окно «Настройки»: скин и сведения о программе.
// Настройки этого устройства: в сундук и на другие устройства не уходят
// labeled — кнопка с подписью (шапка), без неё — только значок (экран входа)
export function SettingsButton({ labeled = false }: { labeled?: boolean }) {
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
      {open && <SettingsDialog onClose={() => setOpen(false)} />}
    </>
  )
}

function SettingsDialog({ onClose }: { onClose: () => void }) {
  const [version, setVersion] = useState<string>()
  useEffect(() => {
    api.updateStatus().then((u) => setVersion(u.current), () => {})
  }, [])
  return (
    <Dialog title="Настройки" onClose={onClose} wide>
      <Section title="Скин" hint="Только на этом устройстве">
        <SkinPicker />
      </Section>
      <Section title="Блокировка" hint="После простоя окно закрывается, нужен пин-код">
        <LockAfter />
      </Section>
      <Section title="О программе">
        <Text tone="muted" size="s">
          Секретница{version ? `, версия ${version}` : ''}. Обновления приходят с GitHub, ставятся по кнопке «Обновить» над списком.
        </Text>
      </Section>
    </Dialog>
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
