// Размер окна под содержимое.
// До сундука (пин-код, первый запуск) окно ровно под форму — compact_window. Сундук открылся — fit_window возвращает окну
// размер, который был до замка, и держит его ровно под список: ни полос прокрутки, ни пустоты внизу, но не больше рабочей
// области экрана (без панели задач). Вход и сундук сменяют друг друга вокруг середины окна, дальше верх стоит на месте;
// не помещается — сдвигается.
// Размер, который человек выбрал сам, не трогаем: он отличается от того, что поставили мы.
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{LogicalSize, Monitor, PhysicalPosition, PhysicalSize, State, WebviewWindow};

type Size = PhysicalSize<u32>;

struct Sizes {
    // Что поставили последним для сундука и когда
    last: Option<Size>,
    at: Option<Instant>,
    // Окно ужато под форму; before — каким оно было до этого, None — сундук ещё не открывали
    compact: bool,
    before: Option<Size>,
}

pub struct Fit(Mutex<Sizes>);

impl Fit {
    pub fn start() -> Self {
        Fit(Mutex::new(Sizes { last: None, at: None, compact: true, before: None }))
    }
}

// Система округляет размер по-своему: пара точек разницы — ещё не рука человека
const SLACK: u32 = 4;
// Не везде новый размер виден сразу: столько верим тому, что поставили
const SETTLE: Duration = Duration::from_millis(400);
// Окно сундука: каким открывается в первый раз и меньше чего не бывает
const FIRST: LogicalSize<f64> = LogicalSize::new(920.0, 480.0);
const MIN: LogicalSize<f64> = LogicalSize::new(420.0, 260.0);

fn err(e: tauri::Error) -> String {
    e.to_string()
}

fn fixed(window: &WebviewWindow) -> Result<bool, String> {
    Ok(window.is_maximized().map_err(err)? || window.is_fullscreen().map_err(err)? || window.is_minimized().map_err(err)?)
}

// Рамка и заголовок: на сколько окно больше содержимого
fn frame(window: &WebviewWindow) -> Result<Size, String> {
    let (outer, inner) = (window.outer_size().map_err(err)?, window.inner_size().map_err(err)?);
    Ok(Size::new(outer.width.saturating_sub(inner.width), outer.height.saturating_sub(inner.height)))
}

fn points(need: f64, scale: f64) -> u32 {
    (need * scale).ceil().max(0.0) as u32
}

// Поставить размер содержимого, не вылезая за рабочую область. center — сохранить середину окна, иначе левый верхний угол
fn place(window: &WebviewWindow, monitor: &Monitor, frame: Size, next: Size, center: bool) -> Result<(), String> {
    let now = window.inner_size().map_err(err)?;
    if next == now {
        return Ok(());
    }
    let area = monitor.work_area();
    let pos = window.outer_position().map_err(err)?;
    let shift = |at: i32, now: u32, next: u32, frame: u32, from: i32, room: u32| {
        let at = if center { at + (now as i32 - next as i32) / 2 } else { at };
        at.min(from + room as i32 - (next + frame) as i32).max(from)
    };
    let to = PhysicalPosition::new(
        shift(pos.x, now.width, next.width, frame.width, area.position.x, area.size.width),
        shift(pos.y, now.height, next.height, frame.height, area.position.y, area.size.height),
    );
    window.set_size(next).map_err(err)?;
    if to != pos {
        window.set_position(to).map_err(err)?;
    }
    Ok(())
}

// width и height — сколько места нужно форме, в точках страницы
#[tauri::command]
pub fn compact_window(window: WebviewWindow, fit: State<'_, Fit>, width: f64, height: f64) -> Result<(), String> {
    // Первый размер форма просит, когда нарисована
    crate::start::step("форма");
    if !(width.is_finite() && height.is_finite()) {
        return Err("Размер окна — не число".into());
    }
    if fixed(&window)? {
        return Ok(());
    }
    let Some(monitor) = window.current_monitor().map_err(err)? else { return Ok(()) };
    let mut sizes = fit.0.lock().unwrap();
    if !sizes.compact {
        sizes.before = Some(window.inner_size().map_err(err)?);
        sizes.compact = true;
        window.set_min_size(None::<LogicalSize<f64>>).map_err(err)?;
    }
    let scale = window.scale_factor().map_err(err)?;
    let frame = frame(&window)?;
    let room = monitor.work_area().size;
    let next = Size::new(
        points(width, scale).min(room.width.saturating_sub(frame.width)),
        points(height, scale).min(room.height.saturating_sub(frame.height)),
    );
    place(&window, &monitor, frame, next, true)
}

// width и height — сколько места нужно содержимому сундука, в точках страницы; height 0 — высоту пока не менять
#[tauri::command]
pub fn fit_window(window: WebviewWindow, fit: State<'_, Fit>, width: f64, height: f64) -> Result<(), String> {
    if !(width.is_finite() && height.is_finite()) {
        return Err("Размер окна — не число".into());
    }
    if fixed(&window)? {
        return Ok(());
    }
    let Some(monitor) = window.current_monitor().map_err(err)? else { return Ok(()) };
    let scale = window.scale_factor().map_err(err)?;
    let frame = frame(&window)?;
    let room = monitor.work_area().size;
    let mut sizes = fit.0.lock().unwrap();
    let opened = sizes.compact;
    let base = if opened {
        sizes.compact = false;
        sizes.before.take().unwrap_or_else(|| FIRST.to_physical(scale))
    } else {
        match sizes.last {
            Some(last) if sizes.at.is_some_and(|at| at.elapsed() < SETTLE) => last,
            _ => window.inner_size().map_err(err)?,
        }
    };
    let by_hand = sizes.last.is_some_and(|l| l.width.abs_diff(base.width) > SLACK || l.height.abs_diff(base.height) > SLACK);
    let next = if by_hand {
        base
    } else {
        Size::new(
            points(width, scale).min(room.width.saturating_sub(frame.width)).max(base.width),
            match height {
                h if h > 0.0 => points(h.max(MIN.height), scale).min(room.height.saturating_sub(frame.height)),
                _ => base.height,
            },
        )
    };
    if !by_hand {
        sizes.last = Some(next);
        sizes.at = Some(Instant::now());
    }
    if opened || !by_hand {
        place(&window, &monitor, frame, next, opened)?;
    }
    if opened {
        window.set_min_size(Some(MIN)).map_err(err)?;
    }
    Ok(())
}
