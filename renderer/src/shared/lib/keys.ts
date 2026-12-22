// Главная клавиша сочетаний: Ctrl, на Mac — Cmd
const mac = /Mac/.test(navigator.platform)
export const modKey = mac ? '⌘' : 'Ctrl'
export const mod = (e: { ctrlKey: boolean; metaKey: boolean }) => (mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey)
