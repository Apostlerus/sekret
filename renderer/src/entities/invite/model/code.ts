// Текст QR-кода → код приглашения или null: обычный код или код своего устройства (my-…). Правильность проверит ядро
export function inviteFrom(text: string): string | null {
  const code = text.trim()
  return /^(my-)?[a-z0-9]{40,}$/.test(code) ? code : null
}
