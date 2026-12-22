import { useRef, type ClipboardEvent } from 'react'
import { readQr } from '@/shared/lib'
import { IconButton, PasswordInput, QrIcon, Text, useToast } from '@/shared/ui'
import { spaced, totpLink, toTotpLink } from '../model/totp'
import { useTotp } from '../model/useTotp'
import s from './FieldsEditor.module.css'

// Ключ 2FA в форме: текстом, ссылкой otpauth:// или снимком QR-кода — вставить (Ctrl+V) или выбрать файл.
// Под полем сразу виден нынешний код: его просит сайт, когда включают 2FA
export function TotpField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const toast = useToast()
  const file = useRef<HTMLInputElement>(null)
  const now = useTotp(totpLink(value))

  const read = async (image: Blob) => {
    try {
      const text = await readQr(image)
      if (!text) throw 'На картинке нет QR-кода или он слишком мелкий'
      onChange(toTotpLink(text))
    } catch (e) {
      toast(typeof e === 'string' ? e : 'Картинка не открылась')
    }
  }
  const paste = (e: ClipboardEvent) => {
    const image = [...e.clipboardData.files].find((f) => f.type.startsWith('image/'))
    if (!image) return
    e.preventDefault()
    void read(image)
  }

  return (
    <div className={s.totp} onPaste={paste}>
      <div className={s.totpRow}>
        <PasswordInput name="totp" placeholder="Ключ, ссылка или снимок QR (Ctrl+V)" value={value} onChange={(e) => onChange(e.target.value)} />
        <IconButton label="Картинка с QR-кодом" onClick={() => file.current?.click()} data-role="totp-file">
          <QrIcon />
        </IconButton>
        <input
          ref={file}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const image = e.target.files?.[0]
            e.target.value = ''
            if (image) void read(image)
          }}
        />
      </div>
      {value.trim() && (
        <Text size="s" tone={now ? 'muted' : 'danger'} data-role="totp-now">
          {now ? `Код сейчас: ${spaced(now.code)} · ещё ${now.left} с` : 'Ключ не распознан'}
        </Text>
      )}
    </div>
  )
}
