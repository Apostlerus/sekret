// Номера ресурсов остаются в ярлыках между обновлениями. Не перенумеровывать.
// 32512 — основной значок Tauri (Орех и латунь), он должен идти первым в EXE.
pub const APP_ICON: u16 = 32512;
pub const DEFAULT_ICON: u16 = 32601;
pub const SKINS: &[(&str, u16)] = &[
    ("wood", APP_ICON),
    ("paper", DEFAULT_ICON),
    ("graphite", 32602),
    ("forest", 32603),
    ("chest", 32604),
    ("nord", 32605),
    ("retro", 32606),
    ("terminal", 32607),
    ("player", 32608),
    ("synthwave", 32609),
    ("cyberpunk", 32610),
    ("metal", 32611),
    ("stone", 32612),
    ("gold", 32613),
];
