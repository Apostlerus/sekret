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
окно (renderer/) --invoke core_call-->  src-tauri (Rust)  --stdin-->   ядро (core/main.js, Bare)
            <--ответ, core-event--                   <--труба--
```

- `core/` — ядро: `vault.js` (сундук на Autobase), `base.js` (открытие базы и голосование, взято из Kot), `main.js` (протокол строк JSON).
- `renderer/` — окно: React, TypeScript, Vite, слои Feature-Sliced Design, как в Kot (подробнее ниже).
- `src-tauri/` — окно и запуск ядра. Ядро закрывается, когда окно закрывает его stdin.
- `scripts/prepare.js` — кладёт ядро и нужные модули в `dist-core/`, Bare — в `src-tauri/binaries/sekret-core-<цель>.exe`.
- `tools/synctest/` — проверка синхронизации без окна.
- `tools/walk.mjs` — проход двух настоящих окон через отладочный порт WebView2, без мыши.

Bare берётся из пакета `bare-runtime-win32-x64` (1.39.0), а не из `bare-sidecar`. Сборка из `bare-sidecar` живёт, только пока открыт канал `Bare.IPC` на дескрипторе 3, а Rust на Windows его ребёнку не передаёт: процесс выходит сразу.

## Команды

```
npm install
cargo run --release --manifest-path tools/synctest/Cargo.toml   # два ядра, запись в обе стороны
cargo tauri dev                                                 # окно из исходников, Vite сам поднимается на 5183
npm run kit                                                     # витрина UI kit и скинов в браузере, без ядра
npm run typecheck                                               # проверка типов окна
npm run build                                                   # установщик: src-tauri/target/release/bundle/nsis/
```

Два окна на одном компьютере: `sekret.exe --name b` — у каждого имени своя папка данных.

Проверку синхронизации нельзя запускать из Node: трубы, которые Node создаёт для дочернего процесса на Windows, ядро на Bare не читает. Rust и Tauri создают обычные анонимные трубы, с ними ядро работает.

Окно запускает ядро с третьим аргументом — именем трубы `\\.\pipe\sekret-…`. Ответы и события ядро пишет туда, а не в stdout: на анонимной трубе stdout под Tauri доходила только первая строка, остальные застревали. Запросы идут через stdin. Без третьего аргумента (synctest) ядро пишет в stdout.

## Окно: слои и UI kit

`renderer/src` разложен по слоям Feature-Sliced Design. Слой импортирует только слои ниже себя, срез — через свой `index.ts`:

- `app/` — корень окна (`App.tsx`), вход приложения `index.tsx` и витрины `kit.tsx`.
- `pages/` — экраны: `setup` (первый запуск), `vault` (сундук), `ui-kit` (витрина).
- `widgets/` — `vault-header` (шапка), `entry-board` (вкладки, форма, список).
- `features/` — действия: `open-vault`, `add-entry`, `copy-secret`, `edit-entry`, `invite-member`, `switch-skin`, `apply-update`. Свои поля записи (токен, ключ API) — `entities/entry` (FieldsEditor) и `copy-secret` (FieldList).
- `entities/` — `entry` (строка записи, фильтр по вкладке и поиску), `vault` (записи и состояние сундука, события ядра).
- `shared/api` — мост к Tauri и ядру; `sample.ts` — ядро-образец для витрины.
- `shared/ui` — UI kit: компоненты и скины. Срезы выше не пишут своих цветов, шрифтов, кнопок и полей, только берут их отсюда.

**Скины.** Десять, как в Winamp: каждый меняет цвета, шрифты, углы, рамки, тени, свечение и фон. Скин — признак `data-skin` у корня страницы, токены — в `shared/ui/theme/skins.css`, список — в `skins.ts`. Выбор хранится в `localStorage` окна, на другие устройства не уходит. Новый скин: блок `[data-skin='…']` в `skins.css` и строка в `SKINS`.

**Витрина.** `npm run kit` открывает `kit.html`: все компоненты в выбранном скине. `kit.html?app&skin=synthwave` — само окно на данных-образце, удобно смотреть скины без сборки.

## Проход окон скриптом

Оба окна запускаются с одним и тем же отладочным портом: у окон общая папка WebView2, и окно с другими флагами не откроется.

```powershell
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=9301'
Start-Process src-tauri\target\release\sekret.exe -ArgumentList '--name','wa'
Start-Process src-tauri\target\release\sekret.exe -ArgumentList '--name','wb'
node tools/walk.mjs 9301
```

Проход ждёт чистые окна: перед ним удалить папки `wa` и `wb` в `%APPDATA%\app.sekret.prototype`. Папку `main` не трогать: там сундук установленной программы.

## Системы и сборка

Программа собирается под Windows (x64), macOS (Apple Silicon) и Ubuntu (x64) в GitHub Actions: `.github/workflows/build.yml`.
- Windows — установщик NSIS. macOS — `.dmg`, подпись ad-hoc, без Apple Developer: при первом запуске macOS спросит, открывать ли программу от неизвестного разработчика (щелчок правой кнопкой → «Открыть»). Ubuntu — `.AppImage` и `.deb`.
- Bare берётся из пакета `bare-runtime`: npm ставит сборку под свою систему (`bare-runtime-<система>-<процессор>`), `scripts/prepare.js` кладёт её рядом с программой.
- Труба ядра на Windows — именованная (`\\.\pipe\…`), на macOS и Linux — сокет Unix во временной папке. `tools/core-smoke.mjs` проверяет ядро через сокет без окна; в CI он идёт на macOS и Ubuntu.
- Пробная сборка без выпуска: Actions → build → Run workflow. Файлы — в артефактах прогона.

## Обновления

Программа сама находит новую версию и показывает плашку «что нового» с кнопкой «Обновить». Без человека ничего не скачивает и не ставит:
по кнопке скачивает установщик (полоса прогресса), проверяет подпись, ставит и открывается заново. Механизм — встроенный updater Tauri:
`latest.json` и подписанные файлы лежат в выпуске на GitHub. Обновляется только основной экземпляр собранной программы.
Windows обновляется установщиком, macOS — архивом `.app`, Ubuntu — `.AppImage` (установленный из `.deb` обновляется заново через `.deb`).

```powershell
npm run release -- "Что нового"
```

Скрипт ставит метку `v<версия>` с текстом «что нового» и заливает её. Метка запускает сборку на трёх системах; когда все три готовы, выпуск публикуется вместе с `latest.json`. Пока сборка идёт, выпуск — черновик, программы его не видят.

Перед выпуском поднять `version` в `package.json`, перенести её в `src-tauri/tauri.conf.json` и `src-tauri/Cargo.toml` (скрипт сделает это сам и попросит закоммитить), закоммитить и залить `main`.

Подпись обновлений: закрытый ключ — `%USERPROFILE%\sekret-release\release.key`, вне репозитория; в GitHub он лежит секретом `TAURI_SIGNING_PRIVATE_KEY`, открытый ключ — в `tauri.conf.json`. Положить ключ в секреты (один раз). Сборка сама убирает из ключа всё, кроме знаков base64: PowerShell, передавая текст через трубу, добавляет в начало метку BOM.

```powershell
wsl -d Ubuntu-22.04 -- bash -lc 'gh secret set TAURI_SIGNING_PRIVATE_KEY --repo Apostlerus/sekret < /mnt/c/Users/$USER/sekret-release/release.key'
```
