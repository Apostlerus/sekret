import { useRef, useState, type ClipboardEvent } from 'react'
import { t } from '@/shared/i18n'
import { readQr } from '@/shared/lib'
import { CameraIcon, IconButton, Input, QrIcon, useToast, type InputProps } from '@/shared/ui'
import { CameraDialog } from './CameraDialog'
import { inviteFrom } from '../model/code'
import s from './Invite.module.css'

// Поле для кода приглашения: текстом, снимком QR-кода (Ctrl+V или файл) или камерой с соседнего экрана.
// Код с картинки только попадает в поле: войти человек нажимает сам
export function InviteField({
  value,
  onChange,
  ...rest
}: Omit<InputProps, 'value' | 'onChange' | 'action' | 'icon'> & { value: string; onChange: (code: string) => void }) {
  const toast = useToast()
  const file = useRef<HTMLInputElement>(null)
  const [camera, setCamera] = useState(false)

  const read = async (image: Blob) => {
    try {
      const text = await readQr(image)
      if (!text) return toast(t('На картинке нет QR-кода или он слишком мелкий'))
      const code = inviteFrom(text)
      if (!code) return toast(t('В этом QR-коде не приглашение'))
      onChange(code)
      toast(t('Код с картинки в поле'))
    } catch {
      toast(t('Картинка не открылась'))
    }
  }
  const paste = (e: ClipboardEvent) => {
    const image = [...e.clipboardData.files].find((f) => f.type.startsWith('image/'))
    if (!image) return
    e.preventDefault()
    void read(image)
  }

  return (
    <div className={s.field} onPaste={paste}>
      <Input mono {...rest} value={value} onChange={(e) => onChange(e.target.value)} />
      {/* Камеры у окна нет в Linux: там её не даёт встроенный браузер */}
      {!!navigator.mediaDevices?.getUserMedia && (
        <IconButton label={t('Прочитать QR-код камерой')} onClick={() => setCamera(true)} data-role="invite-camera">
          <CameraIcon />
        </IconButton>
      )}
      <IconButton label={t('Картинка с QR-кодом (или Ctrl+V в поле)')} onClick={() => file.current?.click()} data-role="invite-file">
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
      {camera && (
        <CameraDialog
          onClose={() => setCamera(false)}
          onCode={(code) => {
            setCamera(false)
            onChange(code)
            toast(t('Код с экрана в поле'))
          }}
        />
      )}
    </div>
  )
}
