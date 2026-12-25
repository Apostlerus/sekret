// Окно Секретницы. Само ничего не хранит: всё делает ядро — отдельный процесс Bare (core/main.js).
// С ядром говорим строками JSON по stdin/stdout (формат — в шапке core/main.js):
//   окно  --invoke core_call-->  Rust  --stdin-->  ядро
//   окно  <--ответ / core-event--  Rust  <--труба--  ядро
// Труба — именованная труба Windows (\\.\pipe\…) или сокет Unix во временной папке (macOS, Linux)
//
// Где что лежит:
//   при разработке  bare.exe из node_modules/bare-runtime-<система>, ядро — core/main.js в папке проекта
//   в установке     sekret-core.exe рядом с sekret.exe (externalBin), ядро — в ресурсах, engine/core.bundle: один файл,
//                   собранный из core/ и пакетов (scripts/prepare.js)
//
// Несколько экземпляров на одном компьютере (для проверки синхронизации): sekret.exe --name b
// У каждого имени своя папка данных.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde_json::{json, Value};
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Read, Write};
use std::path::PathBuf;
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::mpsc::{channel, Sender};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, RunEvent, State, WindowEvent};

#[cfg(windows)]
use std::os::windows::process::CommandExt;
#[cfg(windows)]
use windows::Win32::UI::WindowsAndMessaging::{ShowWindow, SW_SHOW};

mod clip;
mod device;
mod fit;
mod frame;
mod hotkey;
mod lang;
#[cfg(windows)]
mod icon_ids;
mod prefs;
mod save;
mod start;
mod tray;
mod update;
#[cfg(windows)]
mod windows_icons;

type Waiting = Arc<Mutex<HashMap<u64, Sender<Result<Value, String>>>>>;

// Запросы ядру. Оно запускается в своём потоке, и окно его не ждёт: до запуска запросы копятся здесь
enum Input {
    Starting(Vec<u8>),
    Open(ChildStdin),
    // Почему ядра нет: это увидит человек
    Closed(String),
}

pub struct Core {
    input: Arc<Mutex<Input>>,
    child: Arc<Mutex<Option<Child>>>,
    waiting: Waiting,
    next: AtomicU64,
    started: Instant,
    log: Arc<Mutex<std::fs::File>>,
}

impl Core {
    // Журнал окна (window.log в папке данных): какие запросы ушли ядру и чем кончились. Содержимого ответов
    // здесь нет и быть не должно: в ответах сайты, логины, пароли и слова листа восстановления
    fn log(&self, line: &str) {
        let _ = writeln!(self.log.lock().unwrap(), "{:>7} {}", self.started.elapsed().as_millis(), line);
    }
}

// Команда асинхронная: синхронную Tauri выполняет в главном потоке, и пока она ждёт ответа ядра, поток чтения
// не может отдать окну событие (emit тоже ждёт главный поток) — взаимная блокировка, окно остаётся пустым
#[tauri::command]
async fn core_call(app: AppHandle, core: State<'_, Core>, method: String, params: Option<Value>) -> Result<Value, String> {
    start::step("страница");
    let mut params = params.unwrap_or(Value::Null);
    // Где вводится пин-код, ядру нужен и ключ устройства из хранилища системы
    if matches!(method.as_str(), "open" | "setPin" | "unlock" | "changePin") {
        let handle = app.clone();
        let key = tauri::async_runtime::spawn_blocking(move || {
            handle.state::<device::DeviceKey>().get(&handle.config().identifier, &instance_name())
        })
        .await
        .map_err(|e| e.to_string())?;
        if let Err(e) = &key {
            core.log(&format!("хранилище ключей системы: {}", e));
        }
        if !params.is_object() {
            params = json!({});
        }
        params["device"] = key.map(Value::String).unwrap_or(Value::Null);
    }
    let id = core.next.fetch_add(1, Ordering::SeqCst);
    core.log(&format!("-> {} {}", id, method));
    let (tx, rx) = channel();
    core.waiting.lock().unwrap().insert(id, tx);
    let line = json!({ "id": id, "method": method, "params": params }).to_string() + "\n";
    {
        match &mut *core.input.lock().unwrap() {
            Input::Starting(queue) => queue.extend_from_slice(line.as_bytes()),
            Input::Open(stdin) => stdin.write_all(line.as_bytes()).and_then(|_| stdin.flush()).map_err(|_| "Ядро остановилось".to_string())?,
            Input::Closed(why) => return Err(why.clone()),
        }
    }
    tauri::async_runtime::spawn_blocking(move || rx.recv_timeout(Duration::from_secs(60)))
        .await
        .map_err(|e| e.to_string())?
        .map_err(|_| format!("Ядро не ответило на {}", method))?
}

// Сколько миллисекунд прошло от запуска процесса окна: для замера «от запуска до поля поиска»
// Сайт записи — в браузере системы. Только http и https: file:, javascript: и прочее не открываем
#[tauri::command]
fn open_site(app: tauri::AppHandle, url: String) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    let lower = url.to_ascii_lowercase();
    if !(lower.starts_with("https://") || lower.starts_with("http://")) || url.chars().any(|c| c.is_control() || c == ' ') {
        return Err("Не похоже на адрес сайта".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

#[tauri::command]
fn uptime_ms(core: State<'_, Core>) -> u128 {
    core.started.elapsed().as_millis()
}

fn instance_name() -> String {
    let args: Vec<String> = std::env::args().collect();
    args.iter()
        .position(|a| a == "--name")
        .and_then(|i| args.get(i + 1).cloned())
        .filter(|n| n.chars().all(|c| c.is_ascii_alphanumeric() || c == '-'))
        .unwrap_or_else(|| "main".to_string())
}

// Tauri отдаёт путь к ресурсам в длинном виде \\?\F:\..., а Bare такой путь не разбирает (MODULE_NOT_FOUND)
fn plain(path: PathBuf) -> PathBuf {
    let text = path.to_string_lossy();
    match text.strip_prefix(r"\\?\") {
        Some(rest) if !rest.starts_with("UNC\\") => PathBuf::from(rest),
        _ => path,
    }
}

// Что запускать: (программа Bare, файл ядра)
fn core_paths(app: &AppHandle) -> (PathBuf, PathBuf) {
    if cfg!(debug_assertions) {
        let root = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..");
        let platform = if cfg!(windows) { "win32-x64" } else if cfg!(target_os = "macos") { "darwin-arm64" } else { "linux-x64" };
        let exe = if cfg!(windows) { "bare.exe" } else { "bare" };
        let bare = root.join("node_modules").join(format!("bare-runtime-{}", platform)).join("bin").join(exe);
        return (bare, root.join("core").join("main.js"));
    }
    let dir = std::env::current_exe().unwrap().parent().unwrap().to_path_buf();
    let exe = if cfg!(windows) { "sekret-core.exe" } else { "sekret-core" };
    let resources = app.path().resource_dir().unwrap();
    (plain(dir.join(exe)), plain(resources.join("engine").join("core.bundle")))
}

// Подключение к трубе ядра. Ядро — её сервер, окно — единственный клиент
#[cfg(windows)]
fn open_pipe(name: &str) -> std::io::Result<Box<dyn Read + Send>> {
    Ok(Box::new(std::fs::OpenOptions::new().read(true).open(name)?))
}

#[cfg(unix)]
fn open_pipe(name: &str) -> std::io::Result<Box<dyn Read + Send>> {
    let stream = std::os::unix::net::UnixStream::connect(name)?;
    // Соединение уже есть: файл сокета больше не нужен, убираем его из временной папки
    let _ = std::fs::remove_file(name);
    Ok(Box::new(stream))
}

fn start_core(app: &AppHandle, data: PathBuf) -> Core {
    let (bare, entry) = core_paths(app);
    let data = plain(data);
    // stderr ядра — в файл: у окна без консоли унаследовать его некуда
    let log = std::fs::File::create(data.join("core.log")).expect("не создался core.log");
    let mut cmd = Command::new(&bare);
    // Текущая папка — папка ядра. Bare разбирает абсолютный путь F:\... относительно текущей папки, и если
    // та сетевая (\\wsl.localhost\...), получается file://wsl.localhost/F:/... и MODULE_NOT_FOUND
    cmd.current_dir(entry.parent().unwrap());
    // Ответы ядро пишет не в stdout, а в именованную трубу (почему — в core/main.js у outPipe).
    // Имя случайное на каждый запуск; труба создаётся с правами текущего пользователя
    let nonce = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
    #[cfg(windows)]
    let pipe_name = format!(r"\\.\pipe\sekret-{}-{}", std::process::id(), nonce);
    // Сокет Unix: путь не длиннее ~100 знаков, поэтому временная папка и короткое имя
    #[cfg(unix)]
    let pipe_name = std::env::temp_dir().join(format!("sekret-{}-{}.sock", std::process::id(), nonce % 1_000_000_000)).to_string_lossy().into_owned();
    cmd.arg(&entry).arg(&data).arg(&pipe_name);
    cmd.stdin(Stdio::piped()).stdout(Stdio::null()).stderr(Stdio::from(log));
    #[cfg(windows)]
    cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW: без чёрного окна консоли
    let waiting: Waiting = Arc::new(Mutex::new(HashMap::new()));

    let started = Instant::now();
    let winlog = Arc::new(Mutex::new(std::fs::File::create(data.join("window.log")).expect("не создался window.log")));
    let reader_waiting = waiting.clone();
    let reader_log = winlog.clone();
    let input = Arc::new(Mutex::new(Input::Starting(vec![])));
    let child = Arc::new(Mutex::new(None::<Child>));
    let (core_input, core_child) = (input.clone(), child.clone());
    // События окну отдаёт отдельный поток: emit может ждать окно, а чтение ядра ждать не должно
    let handle = app.clone();
    let (events_tx, events_rx) = channel::<Value>();
    std::thread::spawn(move || {
        for msg in events_rx {
            let _ = handle.emit("core-event", msg);
        }
    });
    std::thread::spawn(move || {
        let log = |s: &str| {
            let _ = writeln!(reader_log.lock().unwrap(), "{:>7} {}", started.elapsed().as_millis(), s);
        };
        // Ядра больше нет: ошибка всем, кто ждёт ответа, и всем следующим
        let fail = |error: Result<Value, String>| {
            *core_input.lock().unwrap() = Input::Closed(error.clone().unwrap_err());
            for (_, tx) in reader_waiting.lock().unwrap().drain() {
                let _ = tx.send(error.clone());
            }
        };
        // Свежий файл ядра система сначала проверяет: запуск идёт здесь, а не в главном потоке
        let started_core = cmd.spawn().and_then(|mut core| {
            let mut stdin = core.stdin.take().unwrap();
            let mut input = core_input.lock().unwrap();
            // Closed — программу закрыли раньше, чем ядро запустилось: без stdin оно выйдет само
            if let Input::Starting(queue) = &mut *input {
                stdin.write_all(queue)?;
                stdin.flush()?;
                *core_child.lock().unwrap() = Some(core);
                *input = Input::Open(stdin);
            }
            Ok(())
        });
        if let Err(e) = started_core {
            log(&format!("не запустилось ядро {}: {}", bare.display(), e));
            fail(Err(format!("Не запустилось ядро: {}", e)));
            return;
        }
        start::step("ядро запущено");
        // Ядро открывает трубу, когда загрузит свои модули: ждём, пока оно живо, но не дольше минуты
        let deadline = Instant::now() + Duration::from_secs(60);
        let gone = || !matches!(core_child.lock().unwrap().as_mut().map(|c| c.try_wait()), Some(Ok(None)));
        let mut attempts = 0;
        let out = loop {
            attempts += 1;
            match open_pipe(&pipe_name) {
                Ok(file) => {
                    start::step("ядро готово");
                    log(&format!("подключились к трубе ядра, попытка {}", attempts));
                    break Some(file);
                }
                Err(e) if Instant::now() < deadline && !gone() => {
                    if attempts == 1 {
                        log(&format!("труба ещё не готова: {}", e));
                    }
                    std::thread::sleep(Duration::from_millis(20))
                }
                Err(e) => {
                    log(&format!("не подключились к трубе ядра: {}", e));
                    break None;
                }
            }
        };
        let lines = out.into_iter().flat_map(|file| BufReader::new(file).lines());
        for line in lines {
            let Ok(line) = line else { break };
            let Ok(msg) = serde_json::from_str::<Value>(&line) else {
                log("<- не разобрали ответ ядра");
                continue;
            };
            log(&match (msg.get("id").and_then(|v| v.as_u64()), msg.get("event").and_then(|v| v.as_str())) {
                (Some(id), _) => format!("<- {} {}, {} байт", id, if msg.get("error").is_some() { "ошибка" } else { "ок" }, line.len()),
                (None, Some(event)) => format!("<- событие {}", event),
                _ => "<- без номера".into(),
            });
            if let Some(id) = msg.get("id").and_then(|v| v.as_u64()) {
                if let Some(tx) = reader_waiting.lock().unwrap().remove(&id) {
                    let reply = match msg.get("error") {
                        Some(err) => Err(err.as_str().unwrap_or("ошибка ядра").to_string()),
                        None => Ok(msg.get("result").cloned().unwrap_or(Value::Null)),
                    };
                    let _ = tx.send(reply);
                }
            } else if msg.get("event").is_some() {
                let _ = events_tx.send(msg);
            }
        }
        log("ядро закрыло stdout");
        fail(Err("Ядро остановилось".to_string()));
        let _ = events_tx.send(json!({ "event": "stopped" }));
    });

    Core {
        input,
        child,
        waiting,
        next: AtomicU64::new(1),
        started,
        log: winlog,
    }
}

// Закрыть stdin — ядро само закрывает базу и выходит. Ждём до 5 секунд, потом снимаем
pub fn stop_core(core: &Core) {
    *core.input.lock().unwrap() = Input::Closed("Ядро остановилось".into());
    if let Some(mut child) = core.child.lock().unwrap().take() {
        let deadline = Instant::now() + Duration::from_secs(5);
        while Instant::now() < deadline {
            if let Ok(Some(_)) = child.try_wait() {
                return;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        let _ = child.kill();
    }
}

// Встроенный браузер Windows до 0.0.17 запоминал введённое в формы (сайты, логины) в базе «Web Data». Автозаполнение
// выключено ниже, а накопленное стираем до открытия окна. Файл занят другим экземпляром — сотрём в следующий раз
#[cfg(windows)]
fn forget_forms(app: &AppHandle) {
    let Ok(dir) = app.path().app_local_data_dir() else { return };
    let profile = dir.join("EBWebView").join("Default");
    for name in ["Web Data", "Web Data-journal"] {
        let _ = std::fs::remove_file(profile.join(name));
    }
}

fn main() {
    start::begin();
    let name = instance_name();
    let mut builder = tauri::Builder::default();
    // Повторный запуск показывает окно, которое уже открыто или убрано в трей. Экземпляры с --name живут отдельно
    if name == "main" {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _, _| tray::show(app)));
    }
    let app = builder
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![core_call, uptime_ms, open_site, clip::copy_secret, fit::compact_window, fit::fit_window, frame::window_frame, hotkey::hotkey_status, hotkey::hotkey_set, lang::set_lang, save::save_copy, tray::leave_window, tray::tray_status, tray::tray_set, tray::tray_skin, update::update_status, update::update_now, update::update_check])
        .setup(move |app| {
            let data = app.path().app_data_dir()?.join(&name);
            std::fs::create_dir_all(&data)?;
            start::write_to(&app.path().app_data_dir()?.join(format!("start-{}.log", name)));
            app.manage(prefs::Prefs::load(app.path().app_data_dir()?.join(format!("window-{}.json", name))));
            let core = start_core(app.handle(), data);
            app.manage(core);
            app.manage(clip::Clip::default());
            app.manage(fit::Fit::start());
            app.manage(device::DeviceKey::default());
            #[cfg(windows)]
            forget_forms(app.handle());
            // Обновления — только у основного экземпляра собранной программы
            update::start(app.handle(), !cfg!(debug_assertions) && name == "main");
            let title = lang::title(app.handle());
            let back = frame::back(&app.state::<prefs::Prefs>());
            let mut builder = tauri::WebviewWindowBuilder::new(app, "main", tauri::WebviewUrl::App("index.html".into()))
                .title(&title)
                .general_autofill_enabled(false)
                // Первым будет экран входа: окно сразу маленькое, точный размер даст compact_window
                .inner_size(400.0, 214.0)
                .center();
            if let Some([r, g, b]) = back {
                builder = builder.background_color(tauri::window::Color(r, g, b, 255));
            }
            #[cfg(windows)]
            {
                let skin = app.state::<prefs::Prefs>().get("traySkin");
                let skin = skin.as_str().unwrap_or("paper");
                // Окно покажется, когда шапка уже в цветах скина, но браузера не дождётся (src/start.rs)
                let handle = app.handle().clone();
                start::early::on_window(move |hwnd| {
                    frame::paint_handle(hwnd, &handle.state::<prefs::Prefs>());
                    start::early::fill(hwnd, back.unwrap_or([255; 3]));
                    let _ = unsafe { ShowWindow(hwnd, SW_SHOW) };
                    start::step("окно");
                });
                let window = builder.icon(tray::skin_icon(skin))?.visible(false).build()?;
                start::early::done();
                start::step("браузер");
                if let Err(err) = windows_icons::set_large(window.hwnd()?, skin) {
                    eprintln!("Не удалось установить значок окна: {err}");
                }
                frame::paint(&window, &app.state::<prefs::Prefs>());
                window.show()?;
            }
            #[cfg(not(windows))]
            builder.build()?;
            start::step("окно");
            // Значок и клавиши — после окна: занятая система отвечает на них не сразу
            tray::start(app.handle(), &title);
            hotkey::start(app.handle(), name == "main");
            start::step("трей");
            Ok(())
        })
        .on_window_event(|window, event| match event {
            WindowEvent::CloseRequested { api, .. } => {
                if tray::hide(window) {
                    api.prevent_close();
                }
            }
            WindowEvent::ThemeChanged(_) => {
                if let (Some(main), Some(prefs)) = (window.get_webview_window("main"), window.try_state::<prefs::Prefs>()) {
                    frame::paint(&main, &prefs);
                }
            }
            _ => {}
        })
        .build(tauri::generate_context!())
        .expect("не собралось приложение");

    app.run(|handle, event| {
        // macOS: щелчок по программе в Dock, когда окно в трее
        #[cfg(target_os = "macos")]
        if let RunEvent::Reopen { .. } = event {
            tray::show(handle);
        }
        if let RunEvent::Exit = event {
            if let Some(clip) = handle.try_state::<clip::Clip>() {
                clip.wipe_now();
            }
            if let Some(core) = handle.try_state::<Core>() {
                stop_core(&core);
            }
        }
    });
}
