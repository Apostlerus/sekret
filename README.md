# Секретница — прототип шага 0

Общее хранилище паролей команды без сервера: Autobase поверх Hyperswarm. Окно — Tauri 2, ядро — JavaScript в среде Bare, отдельным процессом.
ТЗ: https://claude.ai/artifact/7WsJRiGNzdtcawiqTP8i7d

Шаг 0 проверяет связку: Tauri + Bare + Autobase, два экземпляра синхронизируют одну запись, размер установщика, запуск, память.
Ролей, мастер-пароля и шифрования полей здесь нет. Вход по приглашению принимается без подтверждения — только для прототипа.

## Что нужно

- Node 22 (для `npm install`; ядро работает под Bare, не под Node)
- Rust и `cargo tauri` (tauri-cli 2)
- Windows: WebView2 (в Windows 11 есть)

## Как устроено

```
окно (ui/)  --invoke core_call-->  src-tauri (Rust)  --stdin-->   ядро (core/main.js, Bare)
            <--ответ, core-event--                   <--труба--
```

- `core/` — ядро: `vault.js` (сундук на Autobase), `base.js` (открытие базы и голосование, взято из Kot), `main.js` (протокол строк JSON).
- `src-tauri/` — окно и запуск ядра. Ядро закрывается, когда окно закрывает его stdin.
- `scripts/prepare.js` — кладёт ядро и нужные модули в `dist-core/`, Bare — в `src-tauri/binaries/sekret-core-<цель>.exe`.
- `tools/synctest/` — проверка синхронизации без окна.
- `tools/walk.mjs` — проход двух настоящих окон через отладочный порт WebView2, без мыши.

Bare берётся из пакета `bare-runtime-win32-x64` (1.39.0), а не из `bare-sidecar`. Сборка из `bare-sidecar` живёт, только пока открыт канал `Bare.IPC` на дескрипторе 3, а Rust на Windows его ребёнку не передаёт: процесс выходит сразу.

## Команды

```
npm install
cargo run --release --manifest-path tools/synctest/Cargo.toml   # два ядра, запись в обе стороны
cargo tauri dev                                                 # окно из исходников
npm run build                                                   # установщик: src-tauri/target/release/bundle/nsis/
```

Два окна на одном компьютере: `sekret.exe --name b` — у каждого имени своя папка данных.

Проверку синхронизации нельзя запускать из Node: трубы, которые Node создаёт для дочернего процесса на Windows, ядро на Bare не читает. Rust и Tauri создают обычные анонимные трубы, с ними ядро работает.

Окно запускает ядро с третьим аргументом — именем трубы `\\.\pipe\sekret-…`. Ответы и события ядро пишет туда, а не в stdout: на анонимной трубе stdout под Tauri доходила только первая строка, остальные застревали. Запросы идут через stdin. Без третьего аргумента (synctest) ядро пишет в stdout.

## Проход окон скриптом

Оба окна запускаются с одним и тем же отладочным портом: у окон общая папка WebView2, и окно с другими флагами не откроется.

```powershell
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=9301'
Start-Process src-tauri\target\release\sekret.exe
Start-Process src-tauri\target\release\sekret.exe -ArgumentList '--name','b'
node tools/walk.mjs 9301
```

Данные окон берутся из чистой папки: перед проходом удалить `%APPDATA%\app.sekret.prototype`.

## Обновления

Программа сама находит новую версию и показывает плашку «что нового» с кнопкой «Обновить». Без человека ничего не скачивает и не ставит:
по кнопке скачивает установщик (полоса прогресса), проверяет подпись, ставит и открывается заново. Механизм — встроенный updater Tauri:
`latest.json` и подписанный установщик лежат в выпуске на GitHub. Обновляется только основной экземпляр собранной программы.

```powershell
npm run release -- "Что нового"
```

Перед выпуском поднять `version` в `package.json`, перенести её в `src-tauri/tauri.conf.json` и `src-tauri/Cargo.toml` (скрипт сделает это сам и попросит закоммитить), закоммитить и залить `main`. Ключ выпуска — `%USERPROFILE%\sekret-release\release.key`, вне репозитория; открытый ключ — в `tauri.conf.json`.
