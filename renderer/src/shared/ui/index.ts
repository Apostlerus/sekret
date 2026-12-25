// UI kit: всё, из чего собран вид окна. Срезы выше берут компоненты только отсюда
// и не пишут у себя ни цветов, ни шрифтов, ни своих кнопок и полей: так скин меняет окно целиком.
//
// Как устроен набор и как добавить скин — README.md рядом.
import './theme/skins.css'
import './theme/festive.css'
import './theme/base.css'

export { applySkin, currentSkin, DEFAULT_SKIN, saveSkin, SKINS, type SkinId } from './theme/skins'
export { cx } from './lib/cx'

export { Button, IconButton, type ButtonProps, type IconButtonProps } from './Button/Button'
export { Input, Checkbox, PasswordInput, Range, Select, TextArea, type InputProps, type SelectProps } from './Input/Input'
export { Tabs } from './Tabs/Tabs'
export { Banner, Bar, Card, Progress, Tag } from './Surface/Surface'
export { Heading, Text, TextLink, type TextProps } from './Text/Text'
export { Dialog, DialogActions } from './Dialog/Dialog'
export { Field } from './Field/Field'
export { Choice, type ChoiceProps } from './Choice/Choice'
export { Menu } from './Menu/Menu'
export { ContextMenu, MenuItem, MenuLine, type MenuPoint } from './Menu/ContextMenu'
export { ToastProvider, useToast, type ToastAction } from './Toast/Toast'
export { Logo } from './Logo/Logo'
export { Spinner } from './Spinner/Spinner'
export { Garland } from './Festive/Garland'
export { Snow } from './Festive/Snow'
export { festiveAllowed, season, setFestiveAllowed, setToday, useFestive, type Season } from './Festive/festive'

export {
  ChevronIcon,
  CloseIcon,
  CopyIcon,
  DiceIcon,
  DownloadIcon,
  EyeIcon,
  EyeOffIcon,
  CameraIcon,
  InviteIcon,
  KeyIcon,
  LinkIcon,
  LockIcon,
  MoveIcon,
  PaletteIcon,
  PencilIcon,
  PlusIcon,
  QrIcon,
  RestoreIcon,
  SearchIcon,
  SettingsIcon,
  StarIcon,
  TagIcon,
  TrashIcon,
  UserIcon,
  UsersIcon
} from './icons'
