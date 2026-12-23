import type { Field } from '@/shared/api'
import { t } from '@/shared/i18n'
import { fieldName, TOTP_NAME } from '../model/field'
import { isTotp, totpLink, toTotpLink } from '../model/totp'
import { Button, CloseIcon, cx, IconButton, Input, LockIcon, PlusIcon } from '@/shared/ui'
import { PasswordField } from './PasswordField'
import { TotpField } from './TotpField'
import s from './FieldsEditor.module.css'

// В форме у поля с кодом 2FA есть пометка: ключ ещё не введён, и по значению поле не узнать. В запись она не идёт
type Draft = Field & { totp?: boolean }
// Поле «Код 2FA» с голым ключом — из CSV, загруженного до 0.0.22: после правки и оно станет кодом
const isCode = (f: Draft) => f.totp || isTotp(f) || (f.name === TOTP_NAME && isTotp({ value: totpLink(f.value) }))

// Свои поля записи в форме: название, значение, замок «скрытое» и удаление. «+ поле» добавляет строку.
// Новое поле скрытое: токены и ключи — самое частое, что сюда кладут
export function FieldsEditor({ fields, onChange }: { fields: Draft[]; onChange: (fields: Draft[]) => void }) {
  const set = (i: number, patch: Partial<Draft>) => onChange(fields.map((f, j) => (j === i ? { ...f, ...patch } : f)))
  return (
    <div className={s.root} data-role="fields">
      {fields.map((f, i) => (
        <div key={i} className={cx(s.row, isCode(f) && s.rowTotp)} data-field={i}>
          <Input name="fieldName" placeholder={t('Поле, например Токен')} value={fieldName(f)} onChange={(e) => set(i, { name: e.target.value })} />
          {isCode(f) ? (
            <TotpField value={f.value} onChange={(value) => set(i, { value, totp: true })} />
          ) : f.secret ? (
            <PasswordField
              onPick={(value) => set(i, { value })}
              name="fieldValue"
              placeholder={t('Значение')}
              value={f.value}
              onChange={(e) => set(i, { value: e.target.value })}
            />
          ) : (
            <Input name="fieldValue" placeholder={t('Значение')} value={f.value} onChange={(e) => set(i, { value: e.target.value })} />
          )}
          {!isCode(f) && (
            <IconButton
              label={f.secret ? t('Скрытое поле: показывать точками') : t('Открытое поле: показывать как есть')}
              aria-pressed={f.secret}
              className={f.secret ? s.on : s.off}
              onClick={() => set(i, { secret: !f.secret })}
              data-role="secret"
            >
              <LockIcon />
            </IconButton>
          )}
          <IconButton label={t('Убрать поле')} onClick={() => onChange(fields.filter((_, j) => j !== i))} data-role="remove-field">
            <CloseIcon />
          </IconButton>
        </div>
      ))}
      <div className={s.add}>
        <Button size="s" variant="ghost" icon={<PlusIcon />} onClick={() => onChange([...fields, { name: '', value: '', secret: true }])} data-role="add-field">
          {t('поле')}
        </Button>
        {!fields.some(isCode) && (
          <Button
            size="s"
            variant="ghost"
            icon={<PlusIcon />}
            onClick={() => onChange([...fields, { name: TOTP_NAME, value: '', secret: true, totp: true }])}
            data-role="add-totp"
          >
            {t('код 2FA')}
          </Button>
        )}
      </div>
    </div>
  )
}

// Поля, которые стоит сохранять: без пустых строк. Ключ 2FA приводим к ссылке; не разобрали — ошибка, запись не сохраняем
export const filledFields = (fields: Draft[]): Field[] =>
  fields
    .filter((f) => !isCode(f) || f.value.trim())
    .map((f) => ({ name: f.name.trim(), value: isCode(f) ? toTotpLink(f.value) : f.value, secret: isCode(f) || f.secret }))
    .filter((f) => f.name || f.value)
