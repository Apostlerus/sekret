import { useEffect, useRef, useState } from 'react'
import { api } from '@/shared/api'
import { t } from '@/shared/i18n'
import { readQrFrame } from '@/shared/lib'
import { Button, Dialog, DialogActions, Text } from '@/shared/ui'
import { inviteFrom } from '../model/code'
import s from './Invite.module.css'

const why = (e: unknown) => {
  const name = e instanceof DOMException ? e.name : ''
  if (name === 'NotAllowedError') return t('Нет разрешения на камеру. Его можно дать в настройках системы или вставить снимок QR-кода')
  if (name === 'NotFoundError') return t('Камеры на этом компьютере не нашлось. Вставьте снимок QR-кода или сам код')
  if (name === 'NotReadableError') return t('Камеру занимает другая программа')
  return t('Камера не открылась. Вставьте снимок QR-кода или сам код')
}

// Камера смотрит на QR-код на соседнем экране. Кадры разбираются здесь и нигде не хранятся; закрыли окошко или убрали
// программу в трей — камера выключается
export function CameraDialog({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const done = useRef({ onCode, onClose })
  done.current = { onCode, onClose }
  const [error, setError] = useState('')
  const [foreign, setForeign] = useState(false)

  useEffect(() => {
    let alive = true
    let stream: MediaStream | undefined
    let timer: ReturnType<typeof setTimeout>
    let off = () => {}
    const stop = () => stream?.getTracks().forEach((t) => t.stop())
    const look = async () => {
      const text = video.current ? await readQrFrame(video.current).catch(() => null) : null
      if (!alive) return
      const code = text && inviteFrom(text)
      if (code) return done.current.onCode(code)
      if (text) setForeign(true)
      timer = setTimeout(look, 200)
    }
    navigator.mediaDevices
      .getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 960 } } })
      .then(async (s) => {
        stream = s
        if (!alive) return stop()
        video.current!.srcObject = s
        await video.current!.play()
        if (alive) void look()
      })
      .catch((e) => alive && setError(why(e)))
    api.onTrayHidden(() => done.current.onClose()).then((unlisten) => (alive ? (off = unlisten) : unlisten()))
    return () => {
      alive = false
      clearTimeout(timer)
      stop()
      off()
    }
  }, [])

  return (
    <Dialog title={t('QR-код с другого экрана')} onClose={onClose}>
      {error ? (
        <Text tone="danger" data-role="camera-error">
          {error}
        </Text>
      ) : (
        <>
          <video ref={video} className={s.video} muted playsInline data-role="camera" />
          <Text tone="muted" size="s">
            {foreign ? t('Это другой QR-код, не приглашение.') : t('Поднесите экран с QR-кодом к камере: код прочтётся сам.')}
          </Text>
        </>
      )}
      <DialogActions>
        <Button variant="ghost" onClick={onClose}>
          {t('Закрыть')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
