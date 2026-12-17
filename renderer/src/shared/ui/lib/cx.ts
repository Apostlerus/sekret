// Склеивает имена классов, пропуская пустое: cx(s.root, active && s.active, className)
export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ')
