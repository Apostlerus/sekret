// Проверка шага 0 без окна: два ядра под Bare, связь через stdin/stdout из Rust — так же, как у окна Tauri.
//   1. A создаёт сундук, B входит по приглашению
//   2. A пишет запись — B её видит
//   3. B меняет запись — A видит версию 2
// Сеть — настоящий Hyperswarm (нужен интернет).
// Запуск из корня проекта: cargo run --release --manifest-path tools/synctest/Cargo.toml
//
// Почему не на Node: трубы, которые Node создаёт для дочернего процесса на Windows, ядро на Bare
// не читает. Rust, как и Tauri, создаёт обычные анонимные трубы, с ними ядро работает.
use serde_json::{json, Value};
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::mpsc::{channel, Receiver, RecvTimeoutError};
use std::time::{Duration, Instant};
#[cfg(windows)]
use std::os::windows::process::CommandExt;

const TIMEOUT: Duration = Duration::from_secs(120);

struct Core {
    name: &'static str,
    child: Child,
    stdin: ChildStdin,
    lines: Receiver<Value>,
    next: u64,
}

impl Core {
    fn start(name: &'static str, bare: &Path, root: &Path, data: &Path) -> Core {
        let mut cmd = Command::new(bare);
        if std::env::var("NOWINDOW").is_ok() {
            #[cfg(windows)]
            cmd.creation_flags(0x0800_0000);
        }
        let mut child = cmd
            .arg(root.join("core").join("main.js"))
            .arg(data.join(name))
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::inherit())
            .spawn()
            .expect("не запустился bare");
        let stdin = child.stdin.take().unwrap();
        let stdout = child.stdout.take().unwrap();
        let (tx, rx) = channel();
        std::thread::spawn(move || {
            for line in BufReader::new(stdout).lines() {
                let Ok(line) = line else { break };
                if let Ok(v) = serde_json::from_str::<Value>(&line) {
                    if tx.send(v).is_err() {
                        break;
                    }
                }
            }
        });
        Core { name, child, stdin, lines: rx, next: 1 }
    }

    fn call(&mut self, method: &str, params: Value) -> Result<Value, String> {
        let id = self.next;
        self.next += 1;
        let line = json!({ "id": id, "method": method, "params": params }).to_string() + "\n";
        self.stdin.write_all(line.as_bytes()).map_err(|e| e.to_string())?;
        self.stdin.flush().map_err(|e| e.to_string())?;
        let start = Instant::now();
        loop {
            let left = TIMEOUT.checked_sub(start.elapsed()).ok_or("нет ответа")?;
            match self.lines.recv_timeout(left) {
                Ok(msg) if msg["id"] == json!(id) => {
                    if let Some(err) = msg.get("error") {
                        return Err(format!("{}: {}", self.name, err));
                    }
                    return Ok(msg["result"].clone());
                }
                Ok(_) => continue, // событие или чужой ответ
                Err(RecvTimeoutError::Timeout) => return Err(format!("{}: нет ответа на {}", self.name, method)),
                Err(RecvTimeoutError::Disconnected) => return Err(format!("{}: ядро закрылось", self.name)),
            }
        }
    }
}

fn until(what: &str, mut f: impl FnMut() -> Result<bool, String>) -> Result<u128, String> {
    let start = Instant::now();
    while start.elapsed() < TIMEOUT {
        if f()? {
            return Ok(start.elapsed().as_millis());
        }
        std::thread::sleep(Duration::from_millis(200));
    }
    Err(format!("не дождались: {}", what))
}

fn run(bare: &Path, root: &Path, data: &Path) -> Result<(), String> {
    let t0 = Instant::now();
    let mut a = Core::start("a", bare, root, data);
    a.call("open", json!({ "pin": "271828", "name": "A" }))?;
    println!("A открыл сундук за {} мс", t0.elapsed().as_millis());
    let invite = a.call("invite", json!({ "role": "member" }))?["code"].as_str().ok_or("нет кода приглашения")?.to_string();

    let mut b = Core::start("b", bare, root, data);
    b.call("open", json!({ "invite": invite, "pin": "314159", "name": "B" }))?;
    println!("B ждёт, пока пустят");
    let mut key = String::new();
    let ms = until("заявка B у A", || {
        let list = a.call("requests", json!({}))?;
        if let Some(r) = list.as_array().and_then(|l| l.first()) {
            key = r["key"].as_str().unwrap_or_default().to_string();
        }
        Ok(!key.is_empty())
    })?;
    println!("заявка B дошла до A через {} мс", ms);
    a.call("admit", json!({ "key": key }))?;

    let ms = until("B принят писателем", || Ok(b.call("info", json!({}))?["accepted"] == json!(true)))?;
    println!("B принят писателем через {} мс", ms);

    let id = a.call("put", json!({ "title": "Почта бухгалтерии", "site": "mail.example.com", "login": "buh@example.com", "password": "один-два-три" }))?;
    let ms = until("B видит запись A", || {
        let list = b.call("list", json!({}))?;
        Ok(list.as_array().map_or(false, |l| l.iter().any(|e| e["id"] == id)))
    })?;
    println!("B увидел запись A через {} мс", ms);

    b.call("put", json!({ "id": id, "title": "Почта бухгалтерии", "site": "mail.example.com", "login": "buh@example.com", "password": "новый-пароль" }))?;
    let ms = until("A видит правку B", || {
        let list = a.call("list", json!({}))?;
        Ok(list.as_array().map_or(false, |l| {
            l.iter().any(|e| e["id"] == id && e["version"] == json!(2) && e["password"] == json!("новый-пароль") && e["site"] == json!("mail.example.com"))
        }))
    })?;
    println!("A увидел правку B (версия 2) через {} мс", ms);

    a.call("close", json!({}))?;
    b.call("close", json!({}))?;
    let ca = a.child.wait().map_err(|e| e.to_string())?;
    let cb = b.child.wait().map_err(|e| e.to_string())?;
    println!("Ядра вышли: {} и {}", ca, cb);
    println!("ГОТОВО за {} мс", t0.elapsed().as_millis());
    Ok(())
}

fn main() {
    let root: PathBuf = std::env::current_dir().unwrap();
    let exe = if cfg!(windows) { "bare.exe" } else { "bare" };
    let platform = if cfg!(windows) { "win32-x64" } else if cfg!(target_os = "macos") { "darwin-arm64" } else { "linux-x64" };
    let bare = root.join("node_modules").join(format!("bare-runtime-{}", platform)).join("bin").join(exe);
    let stamp = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis();
    let data = root.join(".data").join(format!("synctest-{}", stamp));
    println!("bare: {}", bare.display());
    match run(&bare, &root, &data) {
        Ok(()) => {
            let _ = std::fs::remove_dir_all(&data);
        }
        Err(e) => {
            eprintln!("ОШИБКА: {}", e);
            std::process::exit(1);
        }
    }
}
