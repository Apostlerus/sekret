import type { Field } from '@/shared/api'
import { msg, t } from '@/shared/i18n'

// Названия полей, которые даёт сама Секретница: в форме и при загрузке из файла (core/transfer.js). Хранятся по-русски,
// показываются на языке окна
export const TOTP_NAME = msg('Код 2FA')
const KNOWN = [TOTP_NAME, msg('Адрес'), msg('Другие адреса'), msg('Заметка'), msg('Папка'), msg('Поле')]
export const fieldName = (f: Pick<Field, 'name'>) => (KNOWN.includes(f.name) ? t(f.name) : f.name)
