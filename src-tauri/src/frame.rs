// Системная шапка окна в цветах скина. Кнопки, перетаскивание и раскладки окон остаются родными: Windows 11 сама красит
// шапку в заданный цвет. Windows 10 умеет только светлую и тёмную: берёт ту, что ближе к скину, а цвет отклоняет.
// В macOS и Linux шапка обычная.
//
// Цвета берёт из скина страница (--color-titlebar и --color-on-titlebar в skins.css). Последние лежат в настройках
// устройства (src/prefs.rs), чтобы при запуске шапка была нужного цвета ещё до загрузки страницы
use crate::prefs::Prefs;
use serde_json::json;
use tauri::{State, WebviewWindow};

// #rrggbb
fn parse(color: &str) -> Option<[u8; 3]> {
    let hex = color.strip_prefix('#').filter(|h| h.len() == 6 && h.bytes().all(|b| b.is_ascii_hexdigit()))?;
    let n = u32::from_str_radix(hex, 16).ok()?;
    Some([(n >> 16) as u8, (n >> 8) as u8, n as u8])
}

#[tauri::command]
pub fn window_frame(window: WebviewWindow, prefs: State<'_, Prefs>, caption: String, text: String) -> Result<(), String> {
    if parse(&caption).is_none() || parse(&text).is_none() {
        return Err(format!("Не цвет #rrggbb: {} {}", caption, text));
    }
    let next = json!([caption, text]);
    if prefs.get("frame") != next {
        prefs.set("frame", next)?;
    }
    paint(&window, &prefs);
    Ok(())
}

// Покрасить в последние цвета: при запуске и после смены светлой и тёмной темы Windows
#[cfg(windows)]
pub fn paint(window: &WebviewWindow, prefs: &Prefs) {
    use windows::Win32::Graphics::Dwm::{DwmSetWindowAttribute, DWMWA_CAPTION_COLOR, DWMWA_TEXT_COLOR, DWMWA_USE_IMMERSIVE_DARK_MODE};
    let saved = prefs.get("frame");
    let color = |i: usize| saved[i].as_str().and_then(parse);
    let (Some(caption), Some(text), Ok(hwnd)) = (color(0), color(1), window.hwnd()) else { return };
    // COLORREF: синий, зелёный, красный
    let bgr = |[r, g, b]: [u8; 3]| u32::from_be_bytes([0, b, g, r]);
    let light = |[r, g, b]: [u8; 3]| 299 * u32::from(r) + 587 * u32::from(g) + 114 * u32::from(b);
    // От тёмной темы зависят подсветка кнопок под мышью и рамка окна
    let dark = u32::from(light(text) > light(caption));
    for (attribute, value) in [(DWMWA_USE_IMMERSIVE_DARK_MODE, dark), (DWMWA_CAPTION_COLOR, bgr(caption)), (DWMWA_TEXT_COLOR, bgr(text))] {
        let _ = unsafe { DwmSetWindowAttribute(hwnd, attribute, (&raw const value).cast(), 4) };
    }
}

#[cfg(not(windows))]
pub fn paint(_window: &WebviewWindow, _prefs: &Prefs) {}

#[cfg(test)]
mod tests {
    use super::parse;

    #[test]
    fn colors() {
        assert_eq!(parse("#6b3c18"), Some([0x6b, 0x3c, 0x18]));
        for bad in ["", "#", "#fff", "6b3c18", "#6b3c1", "#6b3c18ff", "#zzzzzz", "#+12345", "rgb(1 2 3)", "#ффф"] {
            assert_eq!(parse(bad), None, "{bad}");
        }
    }
}
