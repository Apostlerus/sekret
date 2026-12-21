// Размер окна под содержимое: когда сундук открылся, окно растёт, чтобы записи были видны без полос прокрутки.
// Только растёт и не больше рабочей области экрана (без панели задач); не помещается ниже — сдвигается вверх и влево.
// Размер, который человек выбрал сам, не трогаем: он отличается от того, что поставили мы.
use std::sync::Mutex;
use tauri::{PhysicalPosition, PhysicalSize, State, WebviewWindow};

#[derive(Default)]
pub struct Fit(Mutex<Option<PhysicalSize<u32>>>);

// Система округляет размер по-своему: пара точек разницы — ещё не рука человека
const SLACK: u32 = 4;

// width и height — сколько места нужно содержимому, в точках страницы
#[tauri::command]
pub fn fit_window(window: WebviewWindow, fit: State<'_, Fit>, width: f64, height: f64) -> Result<(), String> {
    let err = |e: tauri::Error| e.to_string();
    if !(width.is_finite() && height.is_finite()) {
        return Err("Размер окна — не число".into());
    }
    if window.is_maximized().map_err(err)? || window.is_fullscreen().map_err(err)? || window.is_minimized().map_err(err)? {
        return Ok(());
    }
    let Some(monitor) = window.current_monitor().map_err(err)? else { return Ok(()) };
    let inner = window.inner_size().map_err(err)?;
    let mut last = fit.0.lock().unwrap();
    if last.is_some_and(|l| l.width.abs_diff(inner.width) > SLACK || l.height.abs_diff(inner.height) > SLACK) {
        return Ok(());
    }
    let outer = window.outer_size().map_err(err)?;
    let area = monitor.work_area();
    let scale = window.scale_factor().map_err(err)?;
    let want = |need: f64, now: u32, frame: u32, limit: u32| ((need * scale).ceil().max(0.0) as u32).min(limit.saturating_sub(frame)).max(now);
    let next = PhysicalSize::new(
        want(width, inner.width, outer.width.saturating_sub(inner.width), area.size.width),
        want(height, inner.height, outer.height.saturating_sub(inner.height), area.size.height),
    );
    *last = Some(next);
    if next == inner {
        return Ok(());
    }
    window.set_size(next).map_err(err)?;
    let pos = window.outer_position().map_err(err)?;
    let shift = |at: i32, size: u32, from: i32, room: u32| at.min(from + room as i32 - size as i32).max(from);
    let to = PhysicalPosition::new(
        shift(pos.x, outer.width + next.width - inner.width, area.position.x, area.size.width),
        shift(pos.y, outer.height + next.height - inner.height, area.position.y, area.size.height),
    );
    if to != pos {
        window.set_position(to).map_err(err)?;
    }
    Ok(())
}
