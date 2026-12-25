// Значок в трее. Крестик не закрывает программу, а убирает окно в трей: ядро продолжает синхронизироваться с командой.
// Сундук при этом сразу запирается, как и при настоящем закрытии: окно получает событие tray-hidden (renderer/src/app/App.tsx).
// Вернуть окно — щелчок по значку, «Открыть» в его меню или повторный запуск программы; закрыть совсем — «Выход» в меню.
//
// Выключается в «Настройках» (src/prefs.rs)
use crate::lang;
use crate::prefs::Prefs;
use serde_json::{json, Value};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::image::Image;
use tauri::menu::{MenuBuilder, MenuItem, MenuItemBuilder};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, State, Window, Wry};

pub struct Tray {
    on: AtomicBool,
    // None — система без трея: тогда крестик закрывает программу, иначе окно было бы не вернуть
    icon: Option<TrayIcon>,
    // Пункты меню: название меняется вместе с языком окна
    open: Option<MenuItem<Wry>>,
    quit: Option<MenuItem<Wry>>,
}

pub fn start(app: &AppHandle, title: &str) {
    let on = app.state::<Prefs>().get("tray").as_bool().unwrap_or(true);
    let built = if supported() { build(app, title).ok() } else { None };
    let (icon, open, quit) = match built {
        Some((icon, open, quit)) => (Some(icon), Some(open), Some(quit)),
        None => (None, None, None),
    };
    if let Some(icon) = &icon {
        let _ = icon.set_visible(on);
    }
    app.manage(Tray { on: AtomicBool::new(on), icon, open, quit });
}

// Язык сменили: подсказка и меню значка — на нём (src/lang.rs)
pub fn rename(app: &AppHandle) -> tauri::Result<()> {
    let tray = app.state::<Tray>();
    if let Some(icon) = &tray.icon {
        icon.set_tooltip(Some(lang::title(app)))?;
    }
    if let Some(open) = &tray.open {
        open.set_text(lang::pick(app, OPEN.0, OPEN.1))?;
    }
    if let Some(quit) = &tray.quit {
        quit.set_text(lang::pick(app, QUIT.0, QUIT.1))?;
    }
    Ok(())
}

// Только встроенные значки. Старый или неизвестный скин получает «Бумагу».
pub fn skin_icon(skin: &str) -> Image<'static> {
    match skin {
        "graphite" => tauri::include_image!("icons/tray/graphite.png"),
        "forest" => tauri::include_image!("icons/tray/forest.png"),
        "chest" => tauri::include_image!("icons/tray/chest.png"),
        "nord" => tauri::include_image!("icons/tray/nord.png"),
        "retro" => tauri::include_image!("icons/tray/retro.png"),
        "terminal" => tauri::include_image!("icons/tray/terminal.png"),
        "player" => tauri::include_image!("icons/tray/player.png"),
        "synthwave" => tauri::include_image!("icons/tray/synthwave.png"),
        "cyberpunk" => tauri::include_image!("icons/tray/cyberpunk.png"),
        "wood" => tauri::include_image!("icons/tray/wood.png"),
        "metal" => tauri::include_image!("icons/tray/metal.png"),
        "stone" => tauri::include_image!("icons/tray/stone.png"),
        "gold" => tauri::include_image!("icons/tray/gold.png"),
        _ => tauri::include_image!("icons/tray/paper.png"),
    }
}

const OPEN: (&str, &str) = ("Открыть", "Open");
const QUIT: (&str, &str) = ("Выход", "Quit");

fn build(app: &AppHandle, title: &str) -> tauri::Result<(TrayIcon, MenuItem<Wry>, MenuItem<Wry>)> {
    let open = MenuItemBuilder::with_id("open", lang::pick(app, OPEN.0, OPEN.1)).build(app)?;
    let quit = MenuItemBuilder::with_id("quit", lang::pick(app, QUIT.0, QUIT.1)).build(app)?;
    let menu = MenuBuilder::new(app).item(&open).separator().item(&quit).build()?;
    // Трей появляется раньше окна, которое прочитает скин из localStorage.
    let skin = app.state::<Prefs>().get("traySkin");
    let icon = TrayIconBuilder::with_id("main")
        .icon(skin_icon(skin.as_str().unwrap_or("paper")))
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
        })
        .build(app)?;
    Ok((icon, open, quit))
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
    // После leave_window скрыта вся программа, а не только окно
    #[cfg(target_os = "macos")]
    let _ = app.show();
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
    let _ = app.emit("window-away", false);
}

// Крестик: true — окно ушло в трей, закрывать программу не надо
pub fn hide(window: &Window) -> bool {
    let Some(tray) = window.try_state::<Tray>() else { return false };
    if tray.icon.is_none() || !tray.on.load(Ordering::SeqCst) {
        return false;
    }
    let _ = window.emit("tray-hidden", ());
    let _ = window.emit("window-away", true);
    window.hide().is_ok()
}

// Скопировали то, за чем звали окно: оно уходит, и вперёд выходит программа, из которой его позвали. Сундук, в отличие от
// крестика, не запирается: следом часто нужны логин или код 2FA. Запрёт его, как обычно, простой.
// Трея нет или он выключен — окно сворачивается, чтобы осталось на панели задач
#[tauri::command]
pub fn leave_window(app: AppHandle, tray: State<'_, Tray>) -> Result<(), String> {
    let window = app.get_webview_window("main").ok_or("Нет окна")?;
    let _ = app.emit("window-away", true);
    if tray.icon.is_none() || !tray.on.load(Ordering::SeqCst) {
        return window.minimize().map_err(|e| e.to_string());
    }
    // В macOS спрятанное окно оставляет программу впереди: прячем её целиком
    #[cfg(target_os = "macos")]
    return app.hide().map_err(|e| e.to_string());
    #[cfg(not(target_os = "macos"))]
    window.hide().map_err(|e| e.to_string())
}

// on — убирать ли в трей; can — есть ли трей в системе
#[tauri::command]
pub fn tray_status(tray: State<'_, Tray>) -> Value {
    json!({ "on": tray.on.load(Ordering::SeqCst), "can": tray.icon.is_some() })
}

#[tauri::command]
pub fn tray_skin(_window: tauri::WebviewWindow, tray: State<'_, Tray>, prefs: State<'_, Prefs>, skin: String) -> Result<(), String> {
    #[cfg(windows)]
    {
        _window.set_icon(skin_icon(&skin)).map_err(|e| e.to_string())?;
        let hwnd = _window.hwnd().map_err(|e| e.to_string())?;
        crate::windows_icons::set_large(hwnd, &skin).map_err(|e| e.to_string())?;
    }
    if let Some(icon) = &tray.icon {
        icon.set_icon(Some(skin_icon(&skin))).map_err(|e| e.to_string())?;
    }
    if prefs.get("traySkin") != skin {
        prefs.set("traySkin", json!(skin))?;
    }
    #[cfg(windows)]
    if crate::instance_name() == "main" {
        crate::windows_icons::update_shortcuts(&skin);
    }
    Ok(())
}

#[tauri::command]
pub fn tray_set(tray: State<'_, Tray>, prefs: State<'_, Prefs>, on: bool) -> Result<(), String> {
    prefs.set("tray", json!(on))?;
    tray.on.store(on, Ordering::SeqCst);
    if let Some(icon) = &tray.icon {
        icon.set_visible(on).map_err(|e| e.to_string())?;
    }
    Ok(())
}
