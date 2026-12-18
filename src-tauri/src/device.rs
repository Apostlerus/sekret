// Ключ устройства: 32 случайных байта в хранилище ключей системы (Credential Manager в Windows, Связка ключей в macOS,
// Secret Service в Linux). Вместе с пин-кодом из него выводится ключ, которым зашифрован сундук на диске (core/pin.js):
// по одной копии папки данных короткий пин-код не подобрать.
//
// Ядро в хранилище системы не ходит: ключ ему передаёт окно вместе с запросами, где вводится пин-код.
// Хранилища нет (Linux без keyring) или оно не отвечает — ядро получает null и решает само.
use std::sync::Mutex;

#[derive(Default)]
pub struct DeviceKey(Mutex<Option<String>>);

impl DeviceKey {
    // Может ждать человека (macOS и Linux спрашивают разрешение), поэтому не из главного потока
    pub fn get(&self, service: &str, account: &str) -> Result<String, String> {
        let mut cached = self.0.lock().unwrap();
        if let Some(key) = cached.as_ref() {
            return Ok(key.clone());
        }
        let key = load(service, account)?;
        *cached = Some(key.clone());
        Ok(key)
    }
}

fn load(service: &str, account: &str) -> Result<String, String> {
    let entry = keyring::Entry::new(service, account).map_err(|e| e.to_string())?;
    match entry.get_password() {
        Ok(key) if valid(&key) => Ok(key),
        Ok(_) => Err("ключ в хранилище повреждён".into()),
        // Ключа ещё нет: создаём и читаем обратно, чтобы не зашифровать сундук тем, что не сохранилось
        Err(keyring::Error::NoEntry) => {
            let mut bytes = [0u8; 32];
            getrandom::fill(&mut bytes).map_err(|e| e.to_string())?;
            let key: String = bytes.iter().map(|b| format!("{:02x}", b)).collect();
            entry.set_password(&key).map_err(|e| e.to_string())?;
            match keyring::Entry::new(service, account).and_then(|e| e.get_password()) {
                Ok(saved) if saved == key => Ok(key),
                Ok(_) => Err("хранилище вернуло другой ключ".into()),
                Err(e) => Err(e.to_string()),
            }
        }
        Err(e) => Err(e.to_string()),
    }
}

fn valid(key: &str) -> bool {
    key.len() == 64 && key.bytes().all(|b| b.is_ascii_hexdigit())
}
