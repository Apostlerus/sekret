import { useEffect, useState, type ReactNode } from 'react'
import { SkinPicker } from '@/features/switch-skin'
import { api } from '@/shared/api'
import { Button, Dialog, Heading, IconButton, SettingsIcon, Text } from '@/shared/ui'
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
      <Section title="О программе">
        <Text tone="muted" size="s">
          Секретница{version ? `, версия ${version}` : ''}. Обновления приходят с GitHub, ставятся по кнопке «Обновить» над списком.
        </Text>
      </Section>
    </Dialog>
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
