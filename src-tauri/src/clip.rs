// Буфер обмена для паролей. Обычное копирование из окна (navigator.clipboard) для них не годится: Windows кладёт
// скопированное в журнал (Win+V) и отправляет на другие устройства, а сам пароль остаётся в буфере до следующей копии.
// Здесь пароль помечается секретным (для Windows, macOS и менеджеров буфера в Linux) и через 30 секунд стирается,
// если в буфере всё ещё он. Закрыли программу раньше — стирается при выходе.
use arboard::Clipboard;
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Manager};

pub const CLEAR_AFTER: u64 = 30;

#[derive(Default)]
struct Inner {
    // Один на всё время работы: в Linux буфер живёт, пока жив его хозяин
    board: Option<Clipboard>,
    // Что лежит в буфере от нас и какой это по счёту раз: повторная копия продлевает срок
    secret: Option<String>,
    turn: u64,
}

#[derive(Default)]
pub struct Clip(Mutex<Inner>);

impl Clip {
    fn put(&self, text: String) -> Result<u64, String> {
        let mut inner = self.0.lock().unwrap();
        if inner.board.is_none() {
            inner.board = Some(Clipboard::new().map_err(|e| e.to_string())?);
        }
        mark_secret(inner.board.as_mut().unwrap()).text(text.clone()).map_err(|e| e.to_string())?;
        inner.secret = Some(text);
        inner.turn += 1;
        Ok(inner.turn)
    }

    // turn — стирать, только если после него не копировали снова; None — стирать в любом случае (выход).
    // Буфер бывает занят другой программой: тогда false, и попытку повторяют
    fn wipe(&self, turn: Option<u64>) -> bool {
        let mut inner = self.0.lock().unwrap();
        if turn.is_some_and(|t| t != inner.turn) {
            return true;
        }
        let Some(secret) = inner.secret.clone() else { return true };
        let Some(board) = inner.board.as_mut() else { return true };
        let done = match board.get_text() {
            // Человек уже скопировал что-то своё: не трогаем
            Ok(now) if now != secret => true,
            Ok(_) => board.clear().is_ok(),
            Err(arboard::Error::ContentNotAvailable) => true,
            Err(_) => false,
        };
        if done {
            inner.secret = None;
        }
        done
    }

    pub fn wipe_now(&self) {
        for _ in 0..5 {
            if self.wipe(None) {
                return;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
    }
}

#[cfg(windows)]
fn mark_secret(board: &mut Clipboard) -> arboard::Set<'_> {
    use arboard::SetExtWindows;
    board.set().exclude_from_monitoring().exclude_from_cloud().exclude_from_history()
}

#[cfg(target_os = "macos")]
fn mark_secret(board: &mut Clipboard) -> arboard::Set<'_> {
    use arboard::SetExtApple;
    board.set().exclude_from_history()
}

#[cfg(target_os = "linux")]
fn mark_secret(board: &mut Clipboard) -> arboard::Set<'_> {
    use arboard::SetExtLinux;
    board.set().exclude_from_history()
}

// Скопировать пароль; отвечает, через сколько секунд он сотрётся
#[tauri::command]
pub fn copy_secret(app: AppHandle, text: String) -> Result<u64, String> {
    let turn = app.state::<Clip>().put(text)?;
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(CLEAR_AFTER));
        for _ in 0..20 {
            if app.state::<Clip>().wipe(Some(turn)) {
                return;
            }
            std::thread::sleep(Duration::from_millis(250));
        }
    });
    Ok(CLEAR_AFTER)
}
