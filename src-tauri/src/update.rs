// Обновления. Программа сама находит новую версию и показывает плашку «что нового» с кнопкой «Обновить».
// Ничего не скачивает и не ставит без человека: по кнопке скачивает установщик (полоса прогресса),
// проверяет подпись, ставит и открывается заново.
//
// Откуда: встроенный механизм Tauri (tauri-plugin-updater). Файл latest.json и установщик лежат в выпуске
// на GitHub (github.com/Apostlerus/sekret/releases), установщик подписан ключом выпуска; открытый ключ —
// в tauri.conf.json. Выпускает scripts/release.js.
//
// Обновлением занимается только основной экземпляр (без --name) в собранной программе:
// два экземпляра ставили бы одну версию поверх друг друга.
use serde_json::{json, Value};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};

// Как часто проверять, пока программа открыта. Проверка — один маленький запрос latest.json к GitHub
const EVERY: Duration = Duration::from_secs(15 * 60);

#[derive(Default)]
pub struct Updates {
    // Найденная версия: ждёт кнопки «Обновить»
    found: Mutex<Option<Update>>,
    // Что показать в окне: { state, current, version, notes, notesEn, done, total, error }
    //   off         обновления выключены (разработка, второй экземпляр)
    //   none        новее ничего нет
    //   available   есть новая версия, ждём кнопки
    //   loading     скачивается: done и total — байты (total может не прийти)
    //   installing  скачана и проверена, запускается установщик
    //   error       не вышло; кнопка «Обновить» пробует снова
    status: Mutex<Value>,
}

fn set(app: &AppHandle, status: Value) {
    *app.state::<Updates>().status.lock().unwrap() = status.clone();
    let _ = app.emit("update", status);
}

fn current(app: &AppHandle) -> String {
    app.package_info().version.to_string()
}

pub fn start(app: &AppHandle, enabled: bool) {
    app.manage(Updates::default());
    // Свою версию окно узнаёт сразу: ответа GitHub можно и не дождаться
    set(app, json!({ "state": if enabled { "none" } else { "off" }, "current": current(app) }));
    if !enabled {
        return;
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        loop {
            if check(&app).await {
                return; // нашли: дальше решает человек
            }
            tokio::time::sleep(EVERY).await;
        }
    });
}

// true — нашлась новая версия
async fn check(app: &AppHandle) -> bool {
    let found = match app.updater() {
        Ok(updater) => updater.check().await,
        Err(e) => Err(e),
    };
    match found {
        Ok(Some(update)) => {
            let status = json!({ "state": "available", "current": current(app), "version": update.version, "notes": update.body.clone().unwrap_or_default(), "notesEn": update.raw_json.get("notes_en") });
            *app.state::<Updates>().found.lock().unwrap() = Some(update);
            set(app, status);
            true
        }
        Ok(None) => {
            set(app, json!({ "state": "none", "current": current(app) }));
            false
        }
        Err(e) => {
            // Нет сети — не беда: молча попробуем позже. В окне плашку не показываем
            set(app, json!({ "state": "none", "current": current(app), "checkError": e.to_string() }));
            false
        }
    }
}

#[tauri::command]
pub fn update_status(updates: tauri::State<'_, Updates>) -> Value {
    updates.status.lock().unwrap().clone()
}

// «Проверить обновления» в настройках: не ждать следующей проверки по таймеру
#[tauri::command]
pub async fn update_check(app: AppHandle) -> Result<Value, String> {
    let state = app.state::<Updates>().status.lock().unwrap().clone();
    let st = state["state"].as_str().unwrap_or("");
    if st == "off" || st == "loading" || st == "installing" || st == "available" {
        return Ok(state);
    }
    check(&app).await;
    Ok(app.state::<Updates>().status.lock().unwrap().clone())
}

// Кнопка «Обновить»: скачать с прогрессом, поставить, открыть заново. Отвечает сразу, ход — событиями update
#[tauri::command]
pub fn update_now(app: AppHandle) -> Result<(), String> {
    let Some(update) = app.state::<Updates>().found.lock().unwrap().take() else {
        return Err("Новой версии нет".into());
    };
    tauri::async_runtime::spawn(async move {
        let base = json!({ "current": current(&app), "version": update.version, "notes": update.body.clone().unwrap_or_default(), "notesEn": update.raw_json.get("notes_en") });
        let with = |extra: Value| {
            let mut v = base.clone();
            v.as_object_mut().unwrap().extend(extra.as_object().unwrap().clone());
            v
        };
        set(&app, with(json!({ "state": "loading", "done": 0, "total": null })));

        // Окну хватит пяти событий в секунду
        let mut done: u64 = 0;
        let mut last = Instant::now() - Duration::from_secs(1);
        let progress_app = app.clone();
        let progress_with = with.clone();
        let result = update
            .download(
                move |chunk, total| {
                    done += chunk as u64;
                    if last.elapsed() >= Duration::from_millis(200) || Some(done) == total {
                        last = Instant::now();
                        set(&progress_app, progress_with(json!({ "state": "loading", "done": done, "total": total })));
                    }
                },
                || {},
            )
            .await;

        let bytes = match result {
            Ok(bytes) => bytes,
            Err(e) => {
                *app.state::<Updates>().found.lock().unwrap() = Some(update);
                set(&app, with(json!({ "state": "error", "error": e.to_string() })));
                return;
            }
        };
        set(&app, with(json!({ "state": "installing" })));
        // Ядро закрывает базу до установщика: тот заменяет его файлы
        if let Some(core) = app.try_state::<crate::Core>() {
            crate::stop_core(&core);
        }
        // На Windows install запускает установщик и завершает процесс; после установки программа откроется сама.
        // На macOS и Linux он только меняет файлы: открываемся заново сами, крестик старую версию уже не закроет
        match update.install(bytes) {
            Ok(()) => app.request_restart(),
            Err(e) => set(&app, with(json!({ "state": "error", "error": format!("{} — перезапустите программу", e) }))),
        }
    });
    Ok(())
}
