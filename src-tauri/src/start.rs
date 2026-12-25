// Запуск. Окно не ждёт ни встроенного браузера, ни ядра: оно появляется первым, залитое цветом скина, остальное
// догружается. На свежих файлах (после обновления или перезагрузки) браузер и ядро читаются с диска заметно дольше.
//
// Сколько занял каждый шаг, пишем в start-<имя>.log рядом с window-<имя>.json: одна строка на запуск, миллисекунды от
// создания процесса. Шаг дописывается сразу, поэтому и у зависшего запуска видно, где он встал. Секретов здесь нет
use std::fs::{File, OpenOptions};
use std::io::Write;
use std::path::Path;
use std::sync::Mutex;
use std::time::{Instant, SystemTime, UNIX_EPOCH};

// Сколько последних запусков храним
const KEEP: usize = 100;

struct Steps {
    began: Instant,
    done: Vec<&'static str>,
    // Пока не знаем, где папка данных, строка копится здесь
    line: String,
    file: Option<File>,
}

static STEPS: Mutex<Option<Steps>> = Mutex::new(None);

pub fn begin() {
    let began = Instant::now().checked_sub(age()).unwrap_or_else(Instant::now);
    let line = format!("{} {}", stamp(SystemTime::now()), env!("CARGO_PKG_VERSION"));
    *STEPS.lock().unwrap() = Some(Steps { began, done: vec![], line, file: None });
    step("программа");
}

// Шаг сделан. Каждый пишем один раз: повторы (окно спрятали и показали) к запуску не относятся
pub fn step(name: &'static str) {
    let mut steps = STEPS.lock().unwrap();
    let Some(steps) = steps.as_mut() else { return };
    if steps.done.contains(&name) {
        return;
    }
    steps.done.push(name);
    let text = format!(" | {} {}", name, steps.began.elapsed().as_millis());
    match &mut steps.file {
        Some(file) => drop(file.write_all(text.as_bytes())),
        None => steps.line += &text,
    }
}

// Не записалось — запуск из-за этого не останавливаем
pub fn write_to(path: &Path) {
    let old = std::fs::read_to_string(path).unwrap_or_default();
    let lines: Vec<&str> = old.lines().filter(|l| !l.is_empty()).collect();
    if lines.len() >= KEEP {
        let _ = std::fs::write(path, lines[lines.len() - KEEP + 1..].join("\n"));
    }
    let mut steps = STEPS.lock().unwrap();
    let Some(steps) = steps.as_mut() else { return };
    let Ok(mut file) = OpenOptions::new().create(true).append(true).open(path) else { return };
    let _ = file.write_all(format!("{}{}", if lines.is_empty() { "" } else { "\n" }, steps.line).as_bytes());
    steps.file = Some(file);
}

// 2026-12-26 14:03:11 UTC
fn stamp(at: SystemTime) -> String {
    let secs = at.duration_since(UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0);
    let (days, rest) = (secs.div_euclid(86400), secs.rem_euclid(86400));
    // Дни от 1 марта 0000 года: високосный день тогда последний в году
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let (day, month) = (doy - (153 * mp + 2) / 5 + 1, if mp < 10 { mp + 3 } else { mp - 9 });
    let year = yoe + era * 400 + i64::from(month <= 2);
    format!("{year}-{month:02}-{day:02} {:02}:{:02}:{:02} UTC", rest / 3600, rest / 60 % 60, rest % 60)
}

// Сколько процесс уже живёт: до main система читает и проверяет программу
#[cfg(windows)]
fn age() -> std::time::Duration {
    use windows::Win32::Foundation::FILETIME;
    use windows::Win32::System::SystemInformation::GetSystemTimePreciseAsFileTime;
    use windows::Win32::System::Threading::{GetCurrentProcess, GetProcessTimes};
    let ticks = |t: FILETIME| (u64::from(t.dwHighDateTime) << 32) | u64::from(t.dwLowDateTime);
    let (mut created, mut a, mut b, mut c) = (FILETIME::default(), FILETIME::default(), FILETIME::default(), FILETIME::default());
    if unsafe { GetProcessTimes(GetCurrentProcess(), &mut created, &mut a, &mut b, &mut c) }.is_err() {
        return Default::default();
    }
    let now = unsafe { GetSystemTimePreciseAsFileTime() };
    std::time::Duration::from_nanos(ticks(now).saturating_sub(ticks(created)) * 100)
}

#[cfg(not(windows))]
fn age() -> std::time::Duration {
    Default::default()
}

// Показать окно раньше страницы. Tauri создаёт окно и сразу, в том же вызове build(), ждёт браузер: от 0,2 с до
// нескольких секунд. Ожидая, он разбирает сообщения Windows, поэтому таймер этого же потока срабатывает внутри ожидания:
// находим только что созданное окно и отдаём его в ready
#[cfg(windows)]
pub mod early {
    use std::cell::Cell;
    use windows::core::{w, BOOL};
    use windows::Win32::Foundation::{COLORREF, HWND, LPARAM};
    use windows::Win32::Graphics::Dwm::{DwmSetWindowAttribute, DWMWA_CLOAK};
    use windows::Win32::Graphics::Gdi::{CreateSolidBrush, RedrawWindow, RDW_ALLCHILDREN, RDW_ERASE, RDW_INVALIDATE, RDW_UPDATENOW};
    use windows::Win32::System::Threading::GetCurrentThreadId;
    use windows::Win32::UI::WindowsAndMessaging::{
        EnumThreadWindows, FindWindowExW, GetClassNameW, KillTimer, SetClassLongPtrW, SetTimer, ShowWindow, GCLP_HBRBACKGROUND, SW_SHOW,
    };

    type Ready = Box<dyn FnOnce(HWND)>;
    thread_local! { static READY: Cell<Option<Ready>> = const { Cell::new(None) } }

    pub fn on_window(ready: impl FnOnce(HWND) + 'static) {
        READY.set(Some(Box::new(ready)));
        unsafe { SetTimer(None, 0, 10, Some(tick)) };
    }

    // Окно уже показывают обычным путём: таймер, если не успел, больше не нужен
    pub fn done() {
        READY.set(None);
    }

    unsafe extern "system" fn tick(_: HWND, _: u32, timer: usize, _: u32) {
        let Some(ready) = READY.take() else {
            let _ = unsafe { KillTimer(None, timer) };
            return;
        };
        let mut found = HWND::default();
        let _ = unsafe { EnumThreadWindows(GetCurrentThreadId(), Some(is_ours), LPARAM(&raw mut found as isize)) };
        if found.is_invalid() {
            return READY.set(Some(ready)); // ещё не создано
        }
        let _ = unsafe { KillTimer(None, timer) };
        ready(found);
    }

    unsafe extern "system" fn is_ours(hwnd: HWND, found: LPARAM) -> BOOL {
        let mut name = [0u16; 32];
        let len = unsafe { GetClassNameW(hwnd, &mut name) } as usize;
        let ours = String::from_utf16_lossy(&name[..len]) == "Tauri Window";
        if ours {
            unsafe { *(found.0 as *mut HWND) = hwnd };
        }
        (!ours).into()
    }

    // Место под страницу браузер сам не закрашивает: до первой отрисовки там белое или чёрное
    pub fn show(window: HWND, [r, g, b]: [u8; 3]) {
        unsafe {
            if let Ok(place) = FindWindowExW(Some(window), None, w!("WRY_WEBVIEW"), None) {
                // Кисть живёт, пока жив класс окна, то есть до выхода из программы
                let brush = CreateSolidBrush(COLORREF(u32::from_be_bytes([0, b, g, r])));
                SetClassLongPtrW(place, GCLP_HBRBACKGROUND, brush.0 as isize);
            }
            // Спрятанное окно Windows не рисует: показываем его под накидкой и снимаем её, когда цвет уже на месте
            let cloak = |on: u32| {
                let _ = DwmSetWindowAttribute(window, DWMWA_CLOAK, (&raw const on).cast(), 4);
            };
            cloak(1);
            let _ = ShowWindow(window, SW_SHOW);
            let _ = RedrawWindow(Some(window), None, None, RDW_INVALIDATE | RDW_ERASE | RDW_ALLCHILDREN | RDW_UPDATENOW);
            cloak(0);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::stamp;
    use std::time::{Duration, UNIX_EPOCH};

    #[test]
    fn dates() {
        for (secs, text) in [
            (0, "1970-01-01 00:00:00 UTC"),
            (951_782_399, "2000-02-28 23:59:59 UTC"),
            (951_782_400, "2000-02-29 00:00:00 UTC"),
            (951_868_800, "2000-03-01 00:00:00 UTC"),
            (1_798_761_599, "2026-12-31 23:59:59 UTC"),
            (1_798_761_600, "2027-01-01 00:00:00 UTC"),
        ] {
            assert_eq!(stamp(UNIX_EPOCH + Duration::from_secs(secs)), text);
        }
    }
}
