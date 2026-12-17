import { useState } from 'react'
import { currentSkin, Dialog, IconButton, PaletteIcon, saveSkin, SKINS, type SkinId } from '@/shared/ui'
import { SkinSwatch } from './SkinSwatch'
import s from './SkinPicker.module.css'

// Выбор скина: кнопка-палитра в шапке открывает образцы всех скинов, каждый нарисован своими цветами
export function SkinPicker() {
  const [open, setOpen] = useState(false)
  const [skin, setSkin] = useState<SkinId>(currentSkin)
  return (
    <>
      <IconButton label="Скин" onClick={() => setOpen(true)} data-role="skins">
        <PaletteIcon />
      </IconButton>
      {open && (
        <Dialog title="Скин" onClose={() => setOpen(false)}>
          <div className={s.grid}>
            {SKINS.map((k) => (
              <SkinSwatch
                key={k.id}
                skin={k.id}
                title={k.title}
                hint={k.hint}
                selected={k.id === skin}
                onClick={() => {
                  saveSkin(k.id)
                  setSkin(k.id)
                }}
              />
            ))}
          </div>
        </Dialog>
      )}
    </>
  )
}
