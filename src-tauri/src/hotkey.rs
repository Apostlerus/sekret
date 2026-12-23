// Общие клавиши: открывают окно из любой программы, даже когда оно в трее. По умолчанию Ctrl+Alt+P (на Mac — Cmd+Alt+P),
// меняются и выключаются в «Настройках». Сундук они не отпирают: после них, как всегда, пин-код.
// Экземпляры с --name клавиш не занимают.
//
// Окно узнаёт о них событием hotkey: true — его позвали из другой программы, false — оно и так было впереди.
// Позвали и скопировали пароль — окно может сразу уйти (leave_window; выбор — renderer/src/shared/lib/leave.ts)
use crate::{prefs::Prefs, tray};
use serde_json::{json, Value};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

const DEFAULT: &str = "CmdOrCtrl+Alt+KeyP";

pub struct Hotkey {
    can: bool,
    state: Mutex<(String, Option<String>)>,
}

pub fn start(app: &AppHandle, main: bool) {
    // В Wayland программы не видят чужих нажатий
    let wayland = cfg!(target_os = "linux") && std::env::var_os("WAYLAND_DISPLAY").is_some();
    let plugin = tauri_plugin_global_shortcut::Builder::new()
        .with_handler(|app, _, event| {
            if event.state == ShortcutState::Pressed {
                let front = app.get_webview_window("main").is_some_and(|w| w.is_visible().unwrap_or(false) && w.is_focused().unwrap_or(false));
                tray::show(app);
                let _ = app.emit("hotkey", !front);
            }
        })
        .build();
    let can = main && !wayland && app.plugin(plugin).is_ok();
    let key = app.state::<Prefs>().get("hotkey").as_str().unwrap_or(DEFAULT).to_string();
    let error = if can { register(app, &key).err() } else { None };
    app.manage(Hotkey { can, state: Mutex::new((key, error)) });
}

fn register(app: &AppHandle, key: &str) -> Result<(), String> {
    if key.is_empty() {
        return Ok(());
    }
    app.global_shortcut().register(key).map_err(|_| "Эти клавиши уже заняла другая программа: выберите другие".to_string())
}

fn status(hotkey: &Hotkey) -> Value {
    let state = hotkey.state.lock().unwrap();
    json!({ "key": state.0, "can": hotkey.can, "error": state.1 })
}

#[tauri::command]
pub fn hotkey_status(hotkey: State<'_, Hotkey>) -> Value {
    status(&hotkey)
}

// Занятые клавиши тоже запоминаем: окно покажет, что они не работают, пока не выберут другие
#[tauri::command]
pub fn hotkey_set(app: AppHandle, hotkey: State<'_, Hotkey>, prefs: State<'_, Prefs>, key: String) -> Result<Value, String> {
    if !hotkey.can {
        return Err("Общие клавиши в этой системе не работают".into());
    }
    prefs.set("hotkey", json!(key))?;
    let _ = app.global_shortcut().unregister_all();
    let error = register(&app, &key).err();
    *hotkey.state.lock().unwrap() = (key, error);
    Ok(status(&hotkey))
}
