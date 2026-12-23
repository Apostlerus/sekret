// Сохранить копию сундука: куда — выбирает человек в диалоге системы, окно пути не задаёт.
// Содержимое уже зашифровано ядром (core/transfer.js)
use std::io::Write;
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;

// Путь сохранённого файла или None, если передумали
#[tauri::command]
pub async fn save_copy(app: AppHandle, name: String, text: String) -> Result<Option<String>, String> {
    let window = app.get_webview_window("main").ok_or("Нет окна")?;
    tauri::async_runtime::spawn_blocking(move || {
        let picked = app
            .dialog()
            .file()
            .set_parent(&window)
            .set_title(crate::lang::pick(&app, "Куда сохранить копию", "Where to save the backup"))
            .set_file_name(name)
            .add_filter(crate::lang::pick(&app, "Копия Секретницы", "Sekret backup"), &["sekret"])
            .blocking_save_file();
        let Some(picked) = picked else { return Ok(None) };
        let path = picked.into_path().map_err(|e| e.to_string())?;
        let write = || -> std::io::Result<bool> {
            let mut file = std::fs::File::create(&path)?;
            file.write_all(text.as_bytes())?;
            file.sync_all()?;
            // Прочитать обратно: копия, которой нет, хуже, чем ошибка сейчас
            Ok(std::fs::read(&path)? == text.as_bytes())
        };
        match write() {
            Ok(true) => Ok(Some(path.to_string_lossy().into_owned())),
            Ok(false) => Err("Файл записался с ошибкой: сохраните в другое место".into()),
            Err(e) => Err(format!("Не получилось сохранить: {}", e)),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}
