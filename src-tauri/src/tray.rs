// Значок в трее. Крестик не закрывает программу, а убирает окно в трей: ядро продолжает синхронизироваться с командой.
// Сундук при этом сразу запирается, как и при настоящем закрытии: окно получает событие tray-hidden (renderer/src/app/App.tsx).
// Вернуть окно — щелчок по значку, «Открыть» в его меню или повторный запуск программы; закрыть совсем — «Выход» в меню.
//
// Выключается в «Настройках». Выбор лежит рядом с папкой данных, а не в ней: «Забыли пин-код» стирает папку целиком.
use serde_json::{json, Value};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::menu::{MenuBuilder, MenuItemBuilder};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, State, Window};

pub struct Tray {
    on: AtomicBool,
    file: PathBuf,
    // None — система без трея: тогда крестик закрывает программу, иначе окно было бы не вернуть
    icon: Option<TrayIcon>,
}

pub fn start(app: &AppHandle, file: PathBuf, title: &str) {
    let on = std::fs::read_to_string(&file)
        .ok()
        .and_then(|text| serde_json::from_str::<Value>(&text).ok())
        .and_then(|v| v["tray"].as_bool())
        .unwrap_or(true);
    let icon = if supported() { build(app, title).ok() } else { None };
    if let Some(icon) = &icon {
        let _ = icon.set_visible(on);
    }
    app.manage(Tray { on: AtomicBool::new(on), file, icon });
}

fn build(app: &AppHandle, title: &str) -> tauri::Result<TrayIcon> {
    let open = MenuItemBuilder::with_id("open", "Открыть").build(app)?;
    let quit = MenuItemBuilder::with_id("quit", "Выход").build(app)?;
    let menu = MenuBuilder::new(app).item(&open).separator().item(&quit).build()?;
    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip(title)
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "open" => show(app),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                show(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)
}

// В Linux значок рисует библиотека appindicator. Без неё tray-icon роняет программу, поэтому сначала проверяем
#[cfg(target_os = "linux")]
fn supported() -> bool {
    ["libayatana-appindicator3.so.1", "libappindicator3.so.1", "libayatana-appindicator3.so", "libappindicator3.so"]
        .iter()
        .any(|name| unsafe { libloading::Library::new(*name) }.is_ok())
}

#[cfg(not(target_os = "linux"))]
fn supported() -> bool {
    true
}

pub fn show(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

// Крестик: true — окно ушло в трей, закрывать программу не надо
pub fn hide(window: &Window) -> bool {
    let Some(tray) = window.try_state::<Tray>() else { return false };
    if tray.icon.is_none() || !tray.on.load(Ordering::SeqCst) {
        return false;
    }
    let _ = window.emit("tray-hidden", ());
    window.hide().is_ok()
}

// on — убирать ли в трей; can — есть ли трей в системе
#[tauri::command]
pub fn tray_status(tray: State<'_, Tray>) -> Value {
    json!({ "on": tray.on.load(Ordering::SeqCst), "can": tray.icon.is_some() })
}

#[tauri::command]
pub fn tray_set(tray: State<'_, Tray>, on: bool) -> Result<(), String> {
    std::fs::write(&tray.file, json!({ "tray": on }).to_string()).map_err(|e| e.to_string())?;
    tray.on.store(on, Ordering::SeqCst);
    if let Some(icon) = &tray.icon {
        icon.set_visible(on).map_err(|e| e.to_string())?;
    }
    Ok(())
}
