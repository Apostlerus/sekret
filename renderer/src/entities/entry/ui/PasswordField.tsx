import { useState, type ComponentProps } from 'react'
import { t } from '@/shared/i18n'
import { Button, Checkbox, Dialog, DialogActions, DiceIcon, IconButton, PasswordInput, Range, Text } from '@/shared/ui'
import { generatePassword, loadRules, MAX_LENGTH, MIN_LENGTH, saveRules, type PasswordRules } from '../model/generate'
import s from './PasswordField.module.css'

// Поле пароля с кубиком: «Придумать пароль» открывает генератор, «Подставить» кладёт пароль в поле
export function PasswordField({ onPick, ...rest }: Omit<ComponentProps<typeof PasswordInput>, 'extra'> & { onPick: (password: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <PasswordInput
        {...rest}
        extra={
          <IconButton size="s" label={t('Придумать пароль')} onClick={() => setOpen(true)} data-role="generate">
            <DiceIcon />
          </IconButton>
        }
      />
      {open && (
        <Generator
          onClose={() => setOpen(false)}
          onPick={(password) => {
            onPick(password)
            setOpen(false)
          }}
        />
      )}
    </>
  )
}

function Generator({ onClose, onPick }: { onClose: () => void; onPick: (password: string) => void }) {
  const [rules, setRules] = useState(loadRules)
  const [password, setPassword] = useState(() => generatePassword(rules))
  const change = (patch: Partial<PasswordRules>) => {
    const next = { ...rules, ...patch }
    setRules(next)
    saveRules(next)
    setPassword(generatePassword(next))
  }
  return (
    <Dialog title={t('Придумать пароль')} onClose={onClose}>
      <div
        className={s.root}
        data-role="generator"
        onKeyDown={(e) => {
          // Окно стоит внутри формы записи: Enter на ползунке или галочке отправил бы её
          if (e.key !== 'Enter' || (e.target as HTMLElement).tagName !== 'INPUT') return
          e.preventDefault()
          onPick(password)
        }}
      >
        <Text mono className={s.password} data-role="generated">
          {password}
        </Text>
        <label className={s.length}>
          <Text>{t('Длина: {count}', { count: rules.length })}</Text>
          <Range min={MIN_LENGTH} max={MAX_LENGTH} value={rules.length} onChange={(e) => change({ length: Number(e.target.value) })} aria-label={t('Длина')} />
        </label>
        <div className={s.checks}>
          <Checkbox label={t('Заглавные')} checked={rules.upper} onChange={(e) => change({ upper: e.target.checked })} />
          <Checkbox label={t('Цифры')} checked={rules.digits} onChange={(e) => change({ digits: e.target.checked })} />
          <Checkbox label={t('Знаки: ! @ #')} checked={rules.symbols} onChange={(e) => change({ symbols: e.target.checked })} />
          <Checkbox label={t('Без похожих l 1 O 0')} checked={rules.clear} onChange={(e) => change({ clear: e.target.checked })} />
        </div>
      </div>
      <DialogActions>
        <Button variant="ghost" onClick={onClose}>
          {t('Отмена')}
        </Button>
        <Button icon={<DiceIcon />} onClick={() => setPassword(generatePassword(rules))} data-role="another">
          {t('Другой')}
        </Button>
        <Button variant="primary" onClick={() => onPick(password)} data-role="use-password">
          {t('Подставить')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
