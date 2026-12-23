import { useState } from 'react'
import { t } from '@/shared/i18n'
import { currentSkin, saveSkin, SKINS, type SkinId } from '@/shared/ui'
import { SkinSwatch } from './SkinSwatch'
import s from './SkinPicker.module.css'

// Образцы всех скинов, каждый нарисован своими цветами; щелчок ставит скин и запоминает его на устройстве
export function SkinPicker() {
  const [skin, setSkin] = useState<SkinId>(currentSkin)
  return (
    <div className={s.grid} data-role="skin-picker">
      {SKINS.map((k) => (
        <SkinSwatch
          key={k.id}
          skin={k.id}
          title={t(k.title)}
          hint={t(k.hint)}
          selected={k.id === skin}
          onClick={() => {
            saveSkin(k.id)
            setSkin(k.id)
          }}
        />
      ))}
    </div>
  )
}
