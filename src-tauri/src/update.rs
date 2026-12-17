// Обновления. Для человека — как в Kot: программа сама находит новую версию, скачивает её в фоне
// и показывает «что нового». Ставится по кнопке «Перезапустить» или сама, когда окно закрывают.
//
// Откуда: встроенный механизм Tauri (tauri-plugin-updater). Файл latest.json и установщик лежат в выпуске
// на GitHub (github.com/Apostlerus/sekret/releases), установщик подписан ключом выпуска; открытый ключ —
// в tauri.conf.json. Выпускает scripts/release.js.
//
// Обновлением занимается только основной экземпляр (без --name) в собранной программе:
// два экземпляра ставили бы одну версию поверх друг друга.
use serde_json::{json, Value};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};

// Как часто проверять, пока программа открыта
const EVERY: Duration = Duration::from_secs(6 * 60 * 60);

#[derive(Default)]
pub struct Updates {
    // Скачанная и проверенная по подписи версия, ждёт установки
    ready: Mutex<Option<(Update, Vec<u8>)>>,
    // Что показать в окне: { state, version, notes, error }
    //   off      обновления выключены (разработка, второй экземпляр)
    //   none     новее ничего нет
    //   loading  скачивается
    //   ready    скачана, встанет при перезапуске
    //   error    не вышло; попробуем при следующей проверке
    status: Mutex<Value>,
}

fn set(app: &AppHandle, status: Value) {
    let updates = app.state::<Updates>();
    *updates.status.lock().unwrap() = status.clone();
    let _ = app.emit("update", status);
}

pub fn start(app: &AppHandle, enabled: bool) {
    app.manage(Updates::default());
    if !enabled {
        set(app, json!({ "state": "off", "current": app.package_info().version.to_string() }));
        return;
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        loop {
            if check(&app).await {
                return; // версия скачана: дальше ждём перезапуска
            }
            tokio::time::sleep(EVERY).await;
        }
    });
}

// true — новая версия скачана
async fn check(app: &AppHandle) -> bool {
    let current = app.package_info().version.to_string();
    let found = match app.updater() {
        Ok(updater) => updater.check().await,
        Err(e) => Err(e),
    };
    let update = match found {
        Ok(Some(update)) => update,
        Ok(None) => {
            set(app, json!({ "state": "none", "current": current }));
            return false;
        }
        Err(e) => {
            set(app, json!({ "state": "error", "current": current, "error": e.to_string() }));
            return false;
        }
    };
    let version = update.version.clone();
    let notes = update.body.clone().unwrap_or_default();
    set(app, json!({ "state": "loading", "current": current, "version": version, "notes": notes }));
    match update.download(|_, _| {}, || {}).await {
        Ok(bytes) => {
            *app.state::<Updates>().ready.lock().unwrap() = Some((update, bytes));
            set(app, json!({ "state": "ready", "current": current, "version": version, "notes": notes }));
            true
        }
        Err(e) => {
            set(app, json!({ "state": "error", "current": current, "version": version, "error": e.to_string() }));
            false
        }
    }
}

#[tauri::command]
pub fn update_status(updates: tauri::State<'_, Updates>) -> Value {
    updates.status.lock().unwrap().clone()
}

// Кнопка «Перезапустить»: ядро закрывает базу, установщик ставит версию и снова открывает программу
#[tauri::command]
pub fn update_now(app: AppHandle) -> Result<(), String> {
    install(&app, true)
}

// Окно закрывают, а версия скачана: ставим молча, программу заново не открываем
pub fn install_on_exit(app: &AppHandle) {
    let _ = install(app, false);
}

fn install(app: &AppHandle, restart: bool) -> Result<(), String> {
    let Some((update, bytes)) = app.state::<Updates>().ready.lock().unwrap().take() else {
        return Err("Новой версии нет".into());
    };
    if let Some(core) = app.try_state::<crate::Core>() {
        crate::stop_core(&core);
    }
    // На Windows install запускает установщик и завершает процесс сам
    update.restart_after_install(restart).install(bytes).map_err(|e| e.to_string())
}
