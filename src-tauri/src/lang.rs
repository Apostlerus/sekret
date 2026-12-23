// Язык окна: русский или английский. Выбирают его в окне (renderer/src/shared/i18n), здесь на нём заголовок, меню значка
// и диалог сохранения. Ошибки программа отдаёт по-русски, их переводит окно.
use crate::prefs::Prefs;
use serde_json::json;
use tauri::{AppHandle, Manager, State, WebviewWindow};

// Окно ещё не сказало — русский: так было до 0.0.35
pub fn pick(app: &AppHandle, ru: &'static str, en: &'static str) -> &'static str {
    if app.state::<Prefs>().get("lang") == "en" { en } else { ru }
}

pub fn title(app: &AppHandle) -> String {
    let title = pick(app, "Секретница", "Sekret");
    match crate::instance_name() {
        name if name == "main" => title.to_string(),
        name => format!("{} — {}", title, name),
    }
}

#[tauri::command]
pub fn set_lang(app: AppHandle, window: WebviewWindow, prefs: State<'_, Prefs>, lang: String) -> Result<(), String> {
    let lang = if lang == "en" { "en" } else { "ru" };
    if prefs.get("lang") != lang {
        prefs.set("lang", json!(lang))?;
    }
    window.set_title(&title(&app)).map_err(|e| e.to_string())?;
    crate::tray::rename(&app).map_err(|e| e.to_string())
}
