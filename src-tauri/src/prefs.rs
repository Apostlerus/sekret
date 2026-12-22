// Выбор этого устройства, который нужен окну до открытия сундука: трей и общие клавиши. Файл window-<имя>.json лежит рядом
// с папкой данных, а не в ней: «Забыли пин-код» стирает папку целиком. Секретов здесь нет
use serde_json::{json, Value};
use std::path::PathBuf;
use std::sync::Mutex;

pub struct Prefs {
    file: PathBuf,
    values: Mutex<Value>,
}

impl Prefs {
    pub fn load(file: PathBuf) -> Self {
        let values = std::fs::read_to_string(&file).ok().and_then(|text| serde_json::from_str::<Value>(&text).ok()).filter(Value::is_object);
        Prefs { file, values: Mutex::new(values.unwrap_or_else(|| json!({}))) }
    }

    pub fn get(&self, key: &str) -> Value {
        self.values.lock().unwrap()[key].clone()
    }

    pub fn set(&self, key: &str, value: Value) -> Result<(), String> {
        let mut values = self.values.lock().unwrap();
        let mut next = values.clone();
        next[key] = value;
        std::fs::write(&self.file, next.to_string()).map_err(|e| e.to_string())?;
        *values = next;
        Ok(())
    }
}
