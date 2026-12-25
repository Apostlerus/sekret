// Английские тексты. Ключ — русский текст из кода, слова в {скобках} подставляются. Правила — в index.ts рядом,
// проверка — npm run i18n. Текст стоит у места, где он встречается первым.

// Окно
export const en: Record<string, string> = {
  // app/App.tsx
  'Ядро не открылось: {message}': 'The core did not start: {message}',

  // entities/entry
  Адрес: 'Address',
  'Другие адреса': 'Other addresses',
  Заметка: 'Note',
  Папка: 'Folder',
  'без адреса': 'no address',
  'Это перенос сразу нескольких кодов из Google Authenticator. Нужен QR-код или ключ одного сайта: его показывает сам сайт в настройках входа':
    'This is an export of several codes from Google Authenticator. You need the QR code or the key of a single site: the site shows it in its sign-in settings',
  'Это коды по счётчику (HOTP), а Секретница умеет только коды по времени': 'These are counter-based codes (HOTP). Sekret only supports time-based codes',
  'Ключ 2FA не распознан: нужен ключ из букв и цифр 2–7, ссылка otpauth:// или снимок QR-кода':
    '2FA key not recognised: it should be a key of letters and digits 2–7, an otpauth:// link or a screenshot of the QR code',
  'дата неизвестна': 'date unknown',
  пароль: 'password',
  логин: 'login',
  сайт: 'site',
  комментарий: 'note',
  'код 2FA': '2FA code',
  'свои поля': 'custom fields',
  'удалено {when}': 'deleted {when}',
  'В избранном': 'In favourites',
  'Открыть запись': 'Open entry',
  'Код 2FA': '2FA code',
  'Поле, например Токен': 'Field, for example Token',
  Значение: 'Value',
  'Скрытое поле: показывать точками': 'Hidden field: shown as dots',
  'Открытое поле: показывать как есть': 'Open field: shown as is',
  'Убрать поле': 'Remove field',
  поле: 'field',
  'Метки:': 'Labels:',
  'Придумать пароль': 'Generate a password',
  'Длина: {count}': 'Length: {count}',
  Длина: 'Length',
  Заглавные: 'Capitals',
  Цифры: 'Digits',
  'Знаки: ! @ #': 'Symbols: ! @ #',
  'Без похожих l 1 O 0': 'No look-alikes: l 1 O 0',
  Отмена: 'Cancel',
  Другой: 'Another one',
  Подставить: 'Use it',
  'На картинке нет QR-кода или он слишком мелкий': 'No QR code in the picture, or it is too small',
  'Картинка не открылась': 'The picture did not open',
  'Ключ, ссылка или снимок QR (Ctrl+V)': 'Key, link or QR screenshot (Ctrl+V)',
  'Картинка с QR-кодом': 'Picture with a QR code',
  'Код сейчас: {code} · ещё {left} с': 'Code now: {code} · {left} s left',
  'Ключ не распознан': 'Key not recognised',

  // entities/invite
  'Нет разрешения на камеру. Его можно дать в настройках системы или вставить снимок QR-кода':
    'No permission to use the camera. You can grant it in the system settings or paste a screenshot of the QR code',
  'Камеры на этом компьютере не нашлось. Вставьте снимок QR-кода или сам код':
    'No camera found on this computer. Paste a screenshot of the QR code or the code itself',
  'Камеру занимает другая программа': 'The camera is in use by another program',
  'Камера не открылась. Вставьте снимок QR-кода или сам код': 'The camera did not start. Paste a screenshot of the QR code or the code itself',
  'QR-код с другого экрана': 'QR code from another screen',
  'Это другой QR-код, не приглашение.': 'This is a different QR code, not an invitation.',
  'Поднесите экран с QR-кодом к камере: код прочтётся сам.': 'Hold the screen with the QR code up to the camera: the code is read automatically.',
  Закрыть: 'Close',
  'В этом QR-коде не приглашение': 'This QR code is not an invitation',
  'Код с картинки в поле': 'The code from the picture is in the field',
  'Прочитать QR-код камерой': 'Read a QR code with the camera',
  'Картинка с QR-кодом (или Ctrl+V в поле)': 'Picture with a QR code (or Ctrl+V in the field)',
  'Код с экрана в поле': 'The code from the screen is in the field',
  'QR-код приглашения': 'Invitation QR code',

  // entities/member
  админ: 'admin',
  помощник: 'assistant',
  'второй помощник': 'second assistant',
  участник: 'member',
  'только просмотр': 'view only',

  // entities/pin
  '{s} с': '{s} s',
  '{m} мин': '{m} min',
  '{h} ч {m} мин': '{h} h {m} min',
  '{h} ч': '{h} h',
  'Неверный пин-код. Следующая попытка через {time}': 'Wrong PIN. Next attempt in {time}',
  'Неверный пин-код. Без паузы осталось попыток: {left}': 'Wrong PIN. Attempts left before a pause: {left}',
  'Неверный пин-код': 'Wrong PIN',
  'Пин-код — не меньше {PIN_MIN} знаков: цифры или буквы': 'PIN must be at least {PIN_MIN} characters: digits or letters',
  'Пин-коды не совпадают': 'The PINs do not match',
  'Пин-код': 'PIN',
  'Ещё раз': 'Once more',
  'Не меньше {PIN_MIN} знаков. Пин-код шифрует сундук на этом устройстве; забудете — придётся входить заново по приглашению, личные записи пропадут.':
    'At least {PIN_MIN} characters. The PIN encrypts the vault on this device. If you forget it, you will have to join again by invitation, and your personal entries will be lost.',

  // entities/vault
  Прод: 'Prod',
  Стейдж: 'Stage',
  Тест: 'Test',
  Общее: 'Shared',
  'Общее {unnamed}': 'Shared {unnamed}',
  'ядро остановилось': 'the core has stopped',
  'на связи: {n}': 'online: {n}',
  'Записей в журнале: {count}': 'Log records: {count}',
  '{text} · на связи: {peers}': '{text} · online: {peers}',
  'вы: ': 'you: ',
  'ждёт приёма': 'waiting to be let in',
  Сундук: 'Vault',

  // features/add-entry
  Личное: 'Personal',
  'Новая запись': 'New entry',
  'Копия: ': 'Copy of ',
  'Добавлено: ': 'Added: ',
  Сайт: 'Site',
  Логин: 'Login',
  Пароль: 'Password',
  'Кто увидит': 'Who will see it',
  'Только я': 'Only me',
  'Участники «{label}»': 'Members of “{label}”',
  Комментарий: 'Note',
  'Ещё: комментарий, код 2FA, свои поля, метки': 'More: note, 2FA code, custom fields, labels',
  Добавить: 'Add',

  // features/admit-member
  сундук: 'the vault',
  'Подключаем: ': 'Connecting: ',
  'Пустили: ': 'Let in: ',
  'новое устройство': 'new device',
  Отказали: 'Declined',
  '{name} просит подключиться как ваш компьютер': '{name} asks to connect as your computer',
  'Новое устройство': 'New device',
  '{name} просит войти в {vault} как «{role}»': '{name} asks to join {vault} as “{role}”',
  Отказать: 'Decline',
  Подключить: 'Connect',
  Пустить: 'Let in',
  'Он увидит все ваши личные записи. Подключайте, только если сами ввели там код.':
    'It will see all your personal entries. Connect it only if you entered the code there yourself.',
  'Пускайте, только если ждёте этого человека: имя он написал сам. Устройство {key}.':
    'Let them in only if you are expecting this person: they typed the name themselves. Device {key}.',

  // features/apply-update
  Свернуть: 'Collapse',
  'Что нового': 'What’s new',
  'Есть новая версия {version} (у вас {current})': 'Version {version} is available (you have {current})',
  Обновить: 'Update',
  'Скачиваю версию {version}: {size} из {size2} МБ, {percent} %': 'Downloading version {version}: {size} of {size2} MB, {percent}%',
  'Скачиваю версию {version}: {size} МБ': 'Downloading version {version}: {size} MB',
  'Ставлю версию {version}. Программа закроется и откроется снова': 'Installing version {version}. The app will close and open again',
  'Версия {version} не скачалась: {error}': 'Version {version} did not download: {error}',
  Повторить: 'Try again',

  // features/change-pin
  'Введите нынешний пин-код': 'Enter your current PIN',
  'Пин-код сменён': 'PIN changed',
  'Нынешний пин-код': 'Current PIN',
  'Меняем…': 'Changing…',
  'Сменить пин-код': 'Change PIN',

  // features/copy-secret
  'Скопировать: ': 'Copy: ',
  Скрыть: 'Hide',
  Показать: 'Show',
  'ключ 2FA не распознан': '2FA key not recognised',
  '{left} с': '{left} s',
  'Скопировать логин': 'Copy login',
  'без названия': 'untitled',
  Поле: 'Field',

  // features/edit-entry
  Изменить: 'Edit',
  'Изменить: ': 'Edit: ',
  'Прежние значения останутся в истории записи.': 'Previous values stay in the entry’s history.',
  'Запись изменили, пока форма открыта: {who}': 'The entry was changed while the form was open: {who}',
  'кто-то ещё': 'someone else',
  'Взять новую': 'Load the new one',
  '«Взять новую» покажет свежую запись, ваши изменения в форме пропадут. Если сохранить так, чужая правка уйдёт в историю.':
    '“Load the new one” shows the fresh entry and drops your changes in the form. If you save as is, the other edit goes to the history.',
  Сохранить: 'Save',

  // features/entry-history
  'устройство ': 'device ',
  'История записи': 'Entry history',
  'версия {version} · {who}': 'version {version} · {who}',
  'Одна правка перекрыла другую. Посмотреть обе': 'One edit replaced another. View both',
  'две правки сразу': 'two edits at once',
  'Отметка снята': 'Mark removed',
  'Вернули версию ': 'Restored version ',
  'История: ': 'History: ',
  'Запись меняли одновременно': 'The entry was edited at the same time',
  'Оставить как есть': 'Leave as is',
  'Действует версия {version} ({who}). Она перекрыла {lost}. Откройте обе и сравните: нужную верните, а если важны обе правки, перенесите недостающее через «Изменить» и снимите отметку здесь.':
    'Version {version} ({who}) is in effect. It replaced {lost}. Open both and compare: restore the right one, or if both edits matter, copy what is missing with “Edit” and remove the mark here.',
  'версию {version} ({who})': 'version {version} ({who})',
  'Версия {version}, нынешняя': 'Version {version}, current',
  'Версия {version}': 'Version {version}',
  ' · перекрыта': ' · replaced',
  ' · возврат версии {back}': ' · version {back} restored',
  ' · создана': ' · created',
  Открыть: 'Open',
  'Вернуть эту версию': 'Restore this version',
  '{text}Возврат создаёт новую версию, остальные остаются на месте. Историю видят все, кто видит запись.':
    '{text}Restoring creates a new version, the others stay. Everyone who can see the entry can see its history.',
  'Более ранних версий нет: история хранится с версии Секретницы 0.0.20. ': 'There are no earlier versions: history is kept since Sekret 0.0.20. ',

  // features/handover
  'Админ давно не появлялся': 'The admin has not been seen for a long time',
  'Принять права админа': 'Take over as admin',
  'Срок, который он задал, прошёл: вы можете стать админом.': 'The period they set has passed: you can become the admin.',
  'Часы помощника спешат': 'The assistant’s clock is ahead',
  'Заявка на права админа помечена временем, которое ещё не наступило. Спросите у того, кто её подал, и у админа.':
    'The request for admin rights carries a time that has not come yet. Ask the person who sent it, and the admin.',
  '{name}: заявка на права админа': '{name}: request for admin rights',
  Помощник: 'Assistant',
  'Админ давно не появлялся. Передача — не раньше {day}. Если админ откроет Секретницу, заявка снимется сама.':
    'The admin has not been seen for a long time. The handover happens on {day} at the earliest. If the admin opens Sekret, the request is withdrawn automatically.',
  'Вы заявили права админа': 'You have requested admin rights',
  'Теперь вы админ. Сундук переехал в новую базу': 'You are the admin now. The vault has moved to a new database',
  'Стать админом': 'Become admin',
  'Подтвердить можно с {day}. Если админ откроет Секретницу раньше, заявка снимется.':
    'You can confirm from {day}. If the admin opens Sekret before that, the request is withdrawn.',
  'Четырнадцать дней прошли, админ не появился.': 'Fourteen days have passed and the admin has not appeared.',
  'Четырнадцать дней прошли. Осталось дождаться, когда кто-нибудь ещё из участников откроет Секретницу: он заверит срок по своим часам.':
    'Fourteen days have passed. Now another member has to open Sekret: their clock will certify the period.',
  'Назначьте помощника': 'Appoint an assistant',
  'Прежний админ пропал, и права перешли к вам. Чтобы сундук не остался без хозяина снова, назначьте помощника в «Участниках» или пригласите человека.':
    'The previous admin is gone and the rights have passed to you. So that the vault is not left without an owner again, appoint an assistant in “Members” or invite someone.',
  'Это устройство больше не админ': 'This device is no longer the admin',
  'Права админа восстановлены по листу': 'Admin rights were restored from the sheet',
  Понятно: 'Got it',
  'Админ теперь «{name}». {text}': 'The admin is now “{name}”. {text}',
  'Если это были не вы, лист восстановления попал в чужие руки: предупредите команду.':
    'If that was not you, the recovery sheet has fallen into the wrong hands: warn your team.',
  'Прежнее устройство «{oldName}» стало участником. Если компьютер потерян, админ отзывает его в «Участниках».':
    'The previous device “{oldName}” is now a member. If the computer is lost, the admin revokes it in “Members”.',
  'без имени': 'unnamed',
  'Принять права админа?': 'Take over as admin?',
  'Заявку увидят все участники. Через 14 дней вы подтвердите её и станете админом, а прежний админ — участником. Если он откроет Секретницу раньше, заявка снимется.':
    'All members will see the request. In 14 days you confirm it and become the admin, and the previous admin becomes a member. If they open Sekret before that, the request is withdrawn.',
  'Заявка подана': 'Request sent',
  'Подать заявку': 'Send request',
  '3 месяца': '3 months',
  '6 месяцев': '6 months',
  '12 месяцев': '12 months',
  'не передавать': 'never hand over',
  'Срок сохранён': 'Period saved',
  'Если я не появляюсь': 'If I do not show up for',
  'Права админа не перейдут никому: останется только лист восстановления.': 'Admin rights will not pass to anyone: only the recovery sheet remains.',
  'После этого срока помощник может заявить права админа. Заявку видят все, и ещё 14 дней она ждёт: откроете Секретницу — заявка снимется сама.':
    'After this period the assistant can request admin rights. Everyone sees the request, and it waits another 14 days: if you open Sekret, it is withdrawn automatically.',
  ' В сундуке вас двое, поэтому срок считается только по часам помощника: проверить его некому.':
    ' There are only two of you in the vault, so the period is counted by the assistant’s clock alone: there is no one to check it.',

  // features/invite-member
  Пригласить: 'Invite',
  'Пригласить в «{label}»': 'Invite to “{label}”',
  'Пригласить в сундук': 'Invite to the vault',
  Роль: 'Role',
  'Код одноразовый и действует 24 часа. Когда человек введёт его, у вас появится «Пустить?» — ключ сундука он получит только после этого.':
    'The code works once and is valid for 24 hours. When the person enters it, you will see “Let in”: only after that do they get the vault key.',
  'Создать код': 'Create code',
  'Код для роли «{role}». Передайте его человеку: при первом запуске Секретницы он выбирает «Есть приглашение» и вводит код, а если она у него уже есть — в меню «⋯», «Сундуки».':
    'Code for the “{role}” role. Give it to the person: when they first open Sekret, they choose “I have an invitation” and enter the code. If they already use Sekret, it is in the “⋯” menu, “Vaults”.',
  'Человек рядом — пусть наведёт на QR-код камеру своего компьютера: значок камеры в поле для кода. На расстоянии — отправьте код или снимок этого окна.':
    'If the person is nearby, they can point their computer’s camera at the QR code: the camera icon is in the code field. Otherwise send the code or a screenshot of this window.',
  'Действует до {dateTime}, войти по нему можно один раз.': 'Valid until {dateTime}, can be used once.',
  'Код приглашения': 'Invitation code',
  Скопировать: 'Copy',

  // features/lock-vault
  Заблокировать: 'Lock',

  // features/manage-labels
  Метки: 'Labels',
  'По метке сужают список и ищут. На записи их может быть несколько. Пароли метка не скрывает: чтобы разделить доступ, заведите отдельный сундук.':
    'Use labels to filter the list and to search. An entry can have several. A label does not hide passwords: to separate access, create another vault.',
  'В сундуке «{label}»': 'In the vault “{label}”',
  'Для общих записей': 'For shared entries',
  'Для личных записей': 'For personal entries',
  'Меток нет.': 'No labels.',
  'Новая метка: «Сервера», «Бухгалтерия»': 'New label: “Servers”, “Accounting”',
  'Метки сундука меняют админ и помощник.': 'Vault labels are managed by the admin and the assistant.',
  Переименовать: 'Rename',
  'Убрать метку': 'Remove label',

  // features/manage-members
  Участники: 'Members',
  'Без нового ключа остались: ': 'Left without the new key: ',
  '. Им нужно новое приглашение': '. They need a new invitation',
  'Не вышло отозвать из: ': 'Could not revoke from: ',
  '. Попробуйте там ещё раз': '. Try again there',
  'Доступ отозван, сундуки переехали': 'Access revoked, the vaults have moved',
  'Доступ отозван, сундук переехал': 'Access revoked, the vault has moved',
  'Участники: {label}': 'Members: {label}',
  'Участники сундука': 'Vault members',
  ' (вы)': ' (you)',
  'переезжает в новую базу: примут, когда появится в сети': 'moving to the new database: will be let in when it comes online',
  'ваш второй компьютер, ': 'your second computer, ',
  'тот же человек, ': 'the same person, ',
  'Роль изменена': 'Role changed',
  'Отозвать доступ': 'Revoke access',
  'Помощник и второй помощник — по одному: новый сменяет прежнего. Второй помощник пишет записи, как участник, и может принять права админа, когда молчат и админ, и помощник. После отзыва сундук переезжает в новую базу с новым ключом, остальные переезжают сами.':
    'There is one assistant and one second assistant: a new one replaces the previous one. The second assistant writes entries like a member and can take over as admin when both the admin and the assistant are silent. After access is revoked, the vault moves to a new database with a new key, and the others move automatically.',
  'Имя сохранено': 'Name saved',
  'Ваше имя и устройство: «Мария, ноутбук»': 'Your name and device: “Maria, laptop”',
  'Сохранить имя': 'Save name',
  'Поискать в остальных сундуках не вышло: ': 'Could not search the other vaults: ',
  'Отозвать доступ: ': 'Revoke access: ',
  'Этот человек мог видеть {count}. Стереть их у него нельзя — их надо сменить: список появится во вкладке «Что сменить».':
    'This person could see {count}. They cannot be erased on their side, so they have to be changed: the list appears in the “To change” tab.',
  'пароль|пароля|паролей': 'password|passwords',
  'Ищем его в остальных сундуках…': 'Looking for them in the other vaults…',
  'Отозвать и из других сундуков:': 'Also revoke from other vaults:',
  '{title}: там есть «{name}». Похож по имени, проверьте, что это он': '{title}: has “{name}”. The name is similar, check that it is them',
  'Есть он и там, где отозвать его может только админ сундука: {vaults}.': 'They are also in vaults where only the vault admin can revoke them: {vaults}.',
  'Проверьте сами: {unsure}. Узнать его там нельзя, пока не у всех стоит новая Секретница.':
    'Check these yourself: {unsure}. They cannot be recognised there until everyone has the new Sekret.',
  'Только это устройство': 'Only this device',
  'Отозвать из {count}': 'Revoke from {count}',
  'сундука|сундуков|сундуков': 'vault|vaults',
  'Все устройства: {devices}': 'All devices: {devices}',
  Отозвать: 'Revoke',

  // features/manage-vaults
  Сундуки: 'Vaults',
  'Как вас там увидят; пусто — как сейчас': 'How others will see you there; empty means as now',
  'В каждом сундуке свои записи и свои участники. Кого не пригласили, тот о сундуке не узнает.':
    'Each vault has its own entries and its own members. Anyone who was not invited will not know the vault exists.',
  'Сундук назван': 'Vault renamed',
  'Переименовать «{label}»': 'Rename “{label}”',
  'Название сундука': 'Vault name',
  'Новое название увидят все участники.': 'All members will see the new name.',
  'Сундук создан': 'Vault created',
  'Название: «Прод», «Семья»': 'Name: “Production”, “Family”',
  Создать: 'Create',
  'Заявка отправлена: ждём, пока вас пустят': 'Request sent: waiting to be let in',
  'Код приглашения или снимок QR (Ctrl+V)': 'Invitation code or QR screenshot (Ctrl+V)',
  Войти: 'Join',
  'Слова приняты: ищем участников': 'Words accepted: looking for members',
  '24 слова с листа восстановления': '24 words from the recovery sheet (they are in Russian)',
  'Вернуть права': 'Restore rights',
  'Создать сундук': 'Create a vault',
  'Войти по приглашению': 'Join by invitation',
  'Восстановить по листу': 'Recover from the sheet',
  'Убрать сундук «{label}»?': 'Remove the vault “{label}”?',
  'Вы его админ. Убрать можно, только если кроме вас в нём никого нет; его записи пропадут совсем, со всех ваших компьютеров. Вернуть можно будет только из копии.':
    'You are its admin. It can be removed only if there is no one else in it. Its entries will be gone for good from all your computers. Only a backup can bring them back.',
  'Он исчезнет со всех ваших компьютеров, у остальных участников останется. Вернуться можно по новому приглашению.':
    'It will disappear from all your computers, but the other members will keep it. You can come back with a new invitation.',
  'Сундук убран': 'Vault removed',
  Убрать: 'Remove',
  'Убрать сундук': 'Remove vault',

  // features/move-entry
  'Перенесли в «{label}». Пароль видели в «{from}»: смените его': 'Moved to “{label}”. People in “{from}” have seen the password: change it',
  'Перенесли в «{label}»': 'Moved to “{label}”',
  'Перенести в другой сундук': 'Move to another vault',
  'Перенести: ': 'Move: ',
  '{text} История версий не переносится.': '{text} The version history does not move.',
  'Участники «{from}» этот пароль уже видели, поэтому после переноса его надо сменить. Прежняя запись останется там в корзине, её можно вернуть.':
    'Members of “{from}” have already seen this password, so it has to be changed after the move. The old entry stays there in the trash and can be restored.',
  'Запись увидят все участники «{label}». Прежняя останется у вас в корзине.': 'All members of “{label}” will see the entry. The old one stays in your trash.',
  Перенести: 'Move',

  // features/open-site
  'Открыть ': 'Open ',

  // features/open-vault
  Восстановить: 'Recover',
  'Есть приглашение': 'I have an invitation',
  'Код от коллеги или с вашего компьютера': 'A code from a colleague or from your computer',
  'Вы первый, остальных пригласите потом': 'You are the first, invite the others later',
  '24 слова, если прежний компьютер потерян': '24 words, if the previous computer is lost',
  'Напишите имя: по нему пригласивший поймёт, что пускает вас': 'Enter your name: the person who invited you will know whom to let in',
  'Напишите имя: так вас увидят участники': 'Enter your name: this is how members will see you',
  'Вместо кода подойдёт QR: снимок (Ctrl+V в поле) или камера.': 'A QR code works too: a screenshot (Ctrl+V in the field) or the camera.',
  '24 слова с листа по порядку, через пробел': '24 words from the sheet in order, separated by spaces (they are in Russian)',
  'Кто-нибудь из участников должен быть в сети: сундук придёт от него.': 'At least one member has to be online: the vault comes from them.',
  Назад: 'Back',

  // features/own-devices
  'Подключиться не удалось. ': 'Could not connect. ',
  'Ждём другой компьютер: откройте на нём Секретницу и нажмите «Подключить» у «{name}».':
    'Waiting for the other computer: open Sekret on it and press “Connect” next to “{name}”.',
  Отменить: 'Cancel',
  'Личные записи видны на всех ваших компьютерах и больше нигде: у команды их нет. К вашим сундукам новый компьютер подключится сам, с вашими ролями.':
    'Personal entries are visible on all your computers and nowhere else: your team does not have them. A new computer joins your vaults automatically, with your roles.',
  ' (этот компьютер)': ' (this computer)',
  'получит новый ключ, когда появится в сети': 'will get the new key when it comes online',
  'первого сундука этого компьютера на нём нет': 'does not have the first vault of this computer',
  'ещё не дошли сундуки: ': 'vaults still on the way: ',
  Отключить: 'Disconnect',
  'Добавить компьютер': 'Add a computer',
  'У меня есть код': 'I have a code',
  'Отключить: ': 'Disconnect: ',
  'Записи на нём сотрутся, как только он выйдет в сеть. Если компьютер украли, смените и сами пароли: всё, что на нём было, появится во вкладке «Что сменить».':
    'Its entries are erased as soon as it comes online. If the computer was stolen, change the passwords too: everything it had appears in the “To change” tab.',
  'От личных записей отключён. Из сундуков его отзовёт админ или помощник, скажите им: {ask}':
    'Disconnected from personal entries. The admin or the assistant has to revoke it from the vaults, tell them: {ask}',
  'Компьютер отключён': 'Computer disconnected',
  'Добавить свой компьютер': 'Add your computer',
  'Поставьте Секретницу на новый компьютер, выберите «Есть приглашение» и введите этот код или наведите камеру на QR-код. Потом закройте здесь настройки и нажмите «Подключить» над списком записей.':
    'Install Sekret on the new computer, choose “I have an invitation” and enter this code, or point the camera at the QR code. Then close the settings here and press “Connect” above the list of entries.',
  'Код и QR только для вас: никому их не отправляйте и не показывайте, они ведут к личным записям.':
    'The code and the QR are only for you: do not send or show them to anyone, they lead to your personal entries.',
  'Если Секретница на том компьютере уже стоит, введите код в её «Настройках», на вкладке «Устройства», по кнопке «У меня есть код».':
    'If Sekret is already installed on that computer, enter the code in its “Settings”, on the “Devices” tab, with the “I have a code” button.',
  'Действует до {dateTime}, один раз.': 'Valid until {dateTime}, can be used once.',
  Код: 'Code',
  'Подключить этот компьютер': 'Connect this computer',
  'На другом своём компьютере откройте «Настройки», вкладку «Устройства», и нажмите «Добавить компьютер». Код введите сюда.':
    'On your other computer open “Settings”, the “Devices” tab, and press “Add a computer”. Enter the code here.',
  'my-… или снимок QR (Ctrl+V)': 'my-… or a QR screenshot (Ctrl+V)',
  'Личные записи двух компьютеров сложатся вместе, повторов не будет. Сундуки обоих компьютеров появятся на обоих.':
    'The personal entries of both computers are merged without duplicates. The vaults of both computers appear on both.',
  'Этот компьютер отключили от ваших устройств': 'This computer was disconnected from your devices',
  'Личные записи переехали без этого компьютера': 'Personal entries moved without this computer',
  'Начать заново': 'Start over',
  'Личные записи с него стёрты, на остальных ваших компьютерах они остались. Чтобы вернуть их, возьмите там код и введите его здесь: «Настройки», раздел «Мои устройства». «Начать заново» заведёт пустые личные записи.':
    'Personal entries were erased from it and stay on your other computers. To get them back, take a code there and enter it here: “Settings”, “My devices”. “Start over” creates empty personal entries.',

  // features/recovery-sheet
  '24 слова на бумаге. Если этот компьютер сломается или забудется пин-код, по ним вы снова станете админом на другом компьютере. Нужно, чтобы в этот момент был в сети хотя бы один участник: записи придут от него. Личные записи лист не возвращает.':
    '24 words on paper. If this computer breaks or you forget the PIN, they make you the admin again on another computer. At least one member has to be online at that moment: the entries come from them. The sheet does not bring back personal entries.',
  'Сделать новый лист': 'Make a new sheet',
  'Сделать лист': 'Make a sheet',
  'лист сделан': 'the sheet is made',
  'листа ещё нет': 'no sheet yet',
  'Сделать новый лист?': 'Make a new sheet?',
  'Прежний лист перестанет действовать: его можно будет выбросить.': 'The previous sheet stops working and can be thrown away.',
  'Сделать новый': 'Make a new one',
  'Лист восстановления: «{of}»': 'Recovery sheet: “{of}”',
  'Лист восстановления Секретницы': 'Sekret recovery sheet',
  'Лист восстановления Секретницы{of}, {date}': 'Sekret recovery sheet{of}, {date}',
  ', сундук «{of}»': ', vault “{of}”',
  'Как пользоваться: установите Секретницу на новый компьютер и на первом экране выберите «Восстановить по листу»{of}. Кто-то из участников должен быть в сети.':
    'How to use it: install Sekret on a new computer and choose “Recover from the sheet” on the first screen{of}. Type the words as printed, in Russian. At least one member has to be online.',
  ' (если она там уже есть — меню «⋯», «Сундуки»)': ' (if Sekret is already there: the “⋯” menu, “Vaults”)',
  'Кто прочитает лист, тот сможет стать админом. Храните его там же, где важные бумаги, не фотографируйте и не пересылайте. Слова показываются один раз.':
    'Whoever reads the sheet can become the admin. Keep it with your important papers, do not photograph or forward it. The words are shown only once.',
  Напечатать: 'Print',
  'Слова на бумаге, закрыть': 'The words are on paper, close',

  // features/rejoin-vault
  'Сундук{where} не открылся': 'The vault{where} did not open',
  'Остальное работает. Перезапустите Секретницу.': 'Everything else works. Restart Sekret.',
  'Вход не удался': 'Could not join',
  'Сундук{where} едет с другого вашего компьютера': 'The vault{where} is coming from your other computer',
  'Ищем участников сундука': 'Looking for vault members',
  'Ждём, пока вас пустят': 'Waiting to be let in',
  'Подтверждать ничего не нужно: откройте Секретницу на том компьютере, где он уже есть.':
    'Nothing to confirm: open Sekret on the computer that already has it.',
  'Слова приняты. Осталось, чтобы кто-нибудь из участников открыл Секретницу.': 'Words accepted. Now one of the members has to open Sekret.',
  'Попросите пригласившего нажать «Пустить» у «{name}».': 'Ask the person who invited you to press “Let in” next to “{name}”.',
  'Доступ к сундуку{where} отозван': 'Access to the vault{where} was revoked',
  'Доступ к общему сундуку отозван': 'Access to the shared vault was revoked',
  'Сундук{where} переехал без вас': 'The vault{where} moved without you',
  'Общий сундук переехал без вас': 'The shared vault moved without you',
  '{text} Чтобы вернуться, попросите новое приглашение.': '{text} To come back, ask for a new invitation.',
  'Его записи стёрты с этого устройства. Личные записи на месте.': 'Its entries were erased from this device. Your personal entries are safe.',
  'Пока устройство было не в сети, сундук переехал в новую базу, а ключа для этого устройства там нет. Личные записи на месте.':
    'While the device was offline, the vault moved to a new database, and there is no key for this device there. Your personal entries are safe.',
  'Ваше имя: «Мария, ноутбук»': 'Your name: “Maria, laptop”',

  // features/star-entry
  'Убрать из избранного': 'Remove from favourites',
  'В избранное': 'Add to favourites',

  // features/transfer
  'Сохранить копию': 'Save a backup',
  Личные: 'Personal',
  Общие: 'Shared',
  'Пароль копии — не меньше {MIN} знаков': 'The backup password must be at least {MIN} characters',
  'Пароли не совпали': 'The passwords do not match',
  'Секретница {date}.sekret': 'Sekret {date}.sekret',
  'Копия сохранена': 'Backup saved',
  'В копии {count}. Файл:': 'The backup contains {count}. File:',
  'запись|записи|записей': 'entry|entries',
  'Перенесите файл с этого компьютера: на флешку или в облако. Новые записи в него сами не попадут, время от времени делайте копию заново.':
    'Move the file off this computer: to a USB stick or to the cloud. New entries do not get into it automatically, so make a new backup from time to time.',
  Готово: 'Done',
  'Пароль копии, от 12 знаков': 'Backup password, 12 characters or more',
  'Пароль копии не восстановить. Запишите его на бумаге: в самой Секретнице он не поможет, если она пропадёт.':
    'The backup password cannot be recovered. Write it down on paper: keeping it in Sekret will not help if Sekret is gone.',
  'Корзина и прежние версии в копию не входят.': 'The trash and previous versions are not included in the backup.',
  'Сохраняем…': 'Saving…',
  'Сохранить…': 'Save…',
  'Загрузить из файла': 'Import from a file',
  'Подойдёт копия Секретницы (.sekret) или CSV с паролями из другой программы:':
    'You can use a Sekret backup (.sekret) or a CSV with passwords from another app:',
  'Chrome, Яндекс Браузер, Edge, Firefox — «Экспорт паролей» в настройках паролей. Bitwarden — формат .csv. KeePass — KeePass CSV (1.x), KeePassXC — CSV. 1Password — CSV.':
    'Chrome, Yandex Browser, Edge, Firefox: “Export passwords” in the password settings. Bitwarden: the .csv format. KeePass: KeePass CSV (1.x), KeePassXC: CSV. 1Password: CSV.',
  'Файл больше 20 МБ: это не похоже на пароли': 'The file is larger than 20 MB: this does not look like passwords',
  'Это копия Секретницы. Введите пароль, с которым её сохраняли.': 'This is a Sekret backup. Enter the password it was saved with.',
  'Пароль копии': 'Backup password',
  'Читаем…': 'Reading…',
  'Выбрать файл': 'Choose file',
  'Открываем…': 'Opening…',
  Все: 'All',
  'Загружено: {count}': 'Imported: {count}',
  'Копия от {date}': 'Backup from {date}',
  'Из файла: {source}': 'From file: {source}',
  'В файле {count}.{dups}{empty}': 'The file contains {count}.{dups}{empty}',
  ' Уже есть: {dups}, их не предлагаем.': ' Already here: {dups}, not offered.',
  ' Пустых строк пропущено: {empty}.': ' Empty rows skipped: {empty}.',
  'Сундуки, которых здесь нет, — куда': 'Vaults that are not here go to',
  Куда: 'Where to',
  'Личное, видно только вам': 'Personal, only you can see it',
  '«{label}», увидят его участники': '“{label}”, its members will see it',
  'Общее, увидит вся команда': 'Shared, the whole team will see it',
  '{title}: {n} из {count}': '{title}: {n} of {count}',
  'без сайта': 'no site',
  'Новых записей в файле нет.': 'There are no new entries in the file.',
  'Слишком длинные, обрежутся до 10 000 знаков в поле и 32 полей: {cut}.': 'Too long, will be cut to 10,000 characters per field and 32 fields: {cut}.',
  'После загрузки удалите файл CSV, и из корзины тоже: пароли в нём открытым текстом.':
    'After importing, delete the CSV file and empty the recycle bin: the passwords in it are in plain text.',
  'Загружаем…': 'Importing…',
  'Загрузить {count}': 'Import {count}',

  // features/trash-entry
  Удалить: 'Delete',
  'Удалить {name}?': 'Delete {name}?',
  'Запись уйдёт в корзину. Вернуть её можно оттуда: меню «⋯» → «Корзина».':
    'The entry will go to the trash. You can restore it from there: menu “⋯” → “Trash”.',
  'Запись пропадёт у всех участников «{label}» и уйдёт в корзину. Вернуть её можно оттуда: меню «⋯» → «Корзина».':
    'The entry will disappear for all members of “{label}” and go to the trash. You can restore it from there: menu “⋯” → “Trash”.',
  'В корзине: ': 'In the trash: ',
  'Вернул: ': 'Restored: ',
  Вернуть: 'Restore',
  'Удалить навсегда': 'Delete forever',
  'Удалить навсегда: ': 'Delete forever: ',
  'Запись пропадёт из Секретницы, вернуть её будет нельзя.': 'The entry will disappear from Sekret and cannot be restored.',
  'Удалено навсегда': 'Deleted forever',

  // features/unlock
  'Подождите {time}': 'Wait {time}',
  'Проверяем…': 'Checking…',
  'Запускаем…': 'Starting…',
  'Задать пин-код': 'Set PIN',
  'Забыли пин-код?': 'Forgot your PIN?',
  'Забыли пин-код': 'Forgot PIN',
  'Пин-код не восстановить: им зашифрован сундук на этом устройстве. Можно стереть сундук отсюда и войти заново по приглашению — общие записи вернутся от команды.':
    'The PIN cannot be recovered: it encrypts the vault on this device. You can erase the vault here and join again by invitation: the shared entries will come back from your team.',
  'Личные записи этого устройства пропадут насовсем.': 'The personal entries on this device will be lost for good.',
  'Стереть с этого устройства': 'Erase from this device',

  // pages/lock
  'Задайте пин-код для этого устройства': 'Set a PIN for this device',
  'С наступающим!': 'Happy holidays!',
  'С Новым годом!': 'Happy New Year!',
  'Новый год': 'New Year',
  'Гирлянда и снег': 'String lights and snow',
  'Сами появляются 23 декабря и пропадают 10 января.': 'They appear on December 23 and go away on January 10 by themselves.',
  Заблокировано: 'Locked',
  'С версии 0.0.9 сундук на устройстве зашифрован пин-кодом, а окно закрывается после простоя. Задайте пин-код один раз — записи останутся на месте.':
    'Since version 0.0.9 the vault on the device is encrypted with a PIN, and the window locks after a period of inactivity. Set the PIN once, your entries stay in place.',

  // pages/setup
  'Вход по приглашению': 'Join by invitation',
  'Новый сундук': 'New vault',
  'Восстановление по листу': 'Recovery from the sheet',
  'Пароли команды без сервера': 'Team passwords without a server',

  // pages/vault
  'от запуска до списка: {decimal} с': 'from launch to the list: {decimal} s',
  'версия ': 'version ',

  // pages/wait
  'Подключаемся к вашему компьютеру': 'Connecting to your computer',
  'Слова приняты. Осталось, чтобы кто-нибудь из участников открыл Секретницу: сундук придёт от него, подтверждать ничего не нужно. Если все в сети, а сундук не открывается, проверьте, что лист последний: новый лист отменяет прежний.':
    'Words accepted. Now one of the members has to open Sekret: the vault comes from them, nothing to confirm. If everyone is online but the vault does not open, check that the sheet is the latest one: a new sheet cancels the previous one.',
  'Откройте Секретницу на другом своём компьютере и нажмите «Подключить» у «{name}».':
    'Open Sekret on your other computer and press “Connect” next to “{name}”.',
  'Личные записи уже здесь. Осталось получить общий сундук, подтверждать ничего не нужно: оставьте другой компьютер включённым.':
    'Personal entries are already here. The shared vault is still on the way, nothing to confirm: leave the other computer on.',
  'Попросите пригласившего открыть Секретницу и нажать «Пустить» у «{name}». Окно можно закрыть: ожидание продолжится при следующем запуске.':
    'Ask the person who invited you to open Sekret and press “Let in” next to “{name}”. You can close the window: waiting continues the next time you open it.',
  'в сети: {peers}': 'online: {peers}',
  'Ввести другой код': 'Enter another code',

  // shared/lib
  'Сочетания с Win занимает сама Windows: возьмите Ctrl, Alt, Shift': 'Windows itself uses shortcuts with Win: choose Ctrl, Alt, Shift',
  'Эта клавиша не подойдёт: нужна буква, цифра, F1–F12 или пробел': 'This key will not work: use a letter, a digit, F1–F12 or Space',
  'Нужны две из клавиш {modKey}, Alt, Shift и ещё одна': 'Use two of the keys {modKey}, Alt, Shift and one more',
  Пробел: 'Space',
  '30 секунд': '30 seconds',
  '1 минуту': '1 minute',
  '2 минуты': '2 minutes',
  ' в буфере обмена': ' is on the clipboard',
  '{what} в буфере на {time}': '{what} is on the clipboard for {time}',
  'Не удалось скопировать': 'Could not copy',

  // shared/ui
  'Скрыть пароль': 'Hide password',
  'Показать пароль': 'Show password',
  Бумага: 'Paper',
  'Сундук@@скин': 'Chest',
  'Светлый и простой': 'Light and simple',
  Графит: 'Graphite',
  'Тёмный и простой': 'Dark and simple',
  Лес: 'Forest',
  'Спокойный зелёный': 'Calm green',
  'Дерево и латунь, как на значке': 'Wood and brass, as on the icon',
  Север: 'North',
  'Холодный сине-серый': 'Cold grey-blue',
  Ретро: 'Retro',
  'Объёмные кнопки девяностых': 'Raised buttons from the nineties',
  Терминал: 'Terminal',
  'Зелёный фосфор на чёрном': 'Green phosphor on black',
  Плеер: 'Player',
  'Металл и жидкокристаллический экран': 'Metal and a liquid-crystal display',
  Синтвейв: 'Synthwave',
  'Неоновый закат': 'Neon sunset',
  Киберпанк: 'Cyberpunk',
  'Жёлтый неон, срезанные углы': 'Yellow neon, cut corners',
  'Орех и латунь': 'Walnut and brass',
  'Тёмное дерево, кремовая бумага и латунные кнопки': 'Dark wood, cream paper and brass buttons',
  'Стальной сейф': 'Steel safe',
  'Светлая сталь и синие акценты': 'Light steel with blue accents',
  Гранит: 'Granite',
  'Тёмный камень с лавандовыми акцентами': 'Dark stone with lavender accents',
  'Золото и эмаль': 'Gold and enamel',
  'Чёрная эмаль и тёплое золото': 'Black enamel and warm gold',

  // widgets/entry-board
  'У записи не адрес сайта': 'The entry has no site address',
  'У записи нет логина': 'The entry has no login',
  'У записи нет кода 2FA': 'The entry has no 2FA code',
  'У записи нет пароля': 'The entry has no password',
  личное: 'personal',
  'Какие записи показать': 'Which entries to show',
  'У вас здесь только просмотр': 'You can only view here',
  'Что сменить': 'To change',
  Корзина: 'Trash',
  Метка: 'Label',
  'Все метки': 'All labels',
  'Эти пароли знают те, у кого доступа больше нет{text}. Сюда же попадают записи, перенесённые из другого сундука. Стереть пароль у человека нельзя — его надо сменить, а если в записи есть код 2FA, перевыпустить на сайте и его. Запись отмечается сама, когда в ней меняют пароль. Сменено {changed} из {change}.':
    'These passwords are known to people who no longer have access{text}. Entries moved from another vault also get here. You cannot erase a password from someone’s memory, so it has to be changed. If the entry has a 2FA code, reissue it on the site too. An entry is marked automatically when its password changes. Changed {changed} of {change}.',
  'Удалённые записи. Вернуть может любой участник сундука, кроме «только просмотр». Навсегда: личные — вы сами, остальные — админ сундука.':
    'Deleted entries. Any vault member can restore them, except “view only”. Deleting forever: personal entries by you, the rest by the vault admin.',
  'пароль сменён': 'password changed',
  'пароль надо сменить': 'password needs changing',
  'Ничего не нашлось': 'Nothing found',
  'Скопировать пароль': 'Copy password',
  'Скопировать код 2FA': 'Copy 2FA code',
  'Открыть сайт': 'Open site',
  'Сделать копию': 'Duplicate',
  'Удалить…': 'Delete…',
  'Удалить навсегда…': 'Delete forever…',
  'Корзина пуста': 'The trash is empty',
  'Личных записей пока нет. Их видите только вы, на своих компьютерах': 'No personal entries yet. Only you can see them, on your computers',
  'Записей пока нет. Сохраните первый пароль кнопкой «Добавить»': 'No entries yet. Save your first password with the “Add” button',
  '{text} {count} вне этой вкладки: показать все': '{text} {count} outside this tab: show all',
  Ещё: 'Another',
  Есть: 'Found',
  История: 'History',

  // widgets/settings
  'Язык · Language': 'Language',
  поиск: 'search',
  'выбрать запись': 'select an entry',
  'скопировать пароль': 'copy the password',
  'скопировать логин': 'copy the login',
  'скопировать код 2FA': 'copy the 2FA code',
  'открыть сайт': 'open the site',
  'удалить запись': 'delete the entry',
  'новая запись': 'new entry',
  запереть: 'lock',
  'очистить поиск': 'clear the search',
  'Открыть из любой программы': 'Open from any program',
  ' (левой рукой)': ' (left hand)',
  'Свои…': 'Custom…',
  Выключено: 'Off',
  'Нажмите клавиши': 'Press the keys',
  'Скопировали — сразу убрать окно': 'Hide the window right after copying',
  'Только если окно открыли этими клавишами. Вперёд выйдет программа, в которой вы были: останется вставить. Сундук запрётся, как обычно, после простоя.':
    'Only if you opened the window with these keys. The program you were in comes to the front, so you only have to paste. The vault locks as usual, after a period of inactivity.',
  Настройки: 'Settings',
  Вид: 'Appearance',
  Безопасность: 'Security',
  Клавиши: 'Keys',
  Устройства: 'Devices',
  Админ: 'Admin',
  'О программе': 'About',
  'Разделы настроек': 'Settings sections',
  Скин: 'Skin',
  Блокировка: 'Locking',
  'После простоя сундук запирается, нужен пин-код': 'After a period of inactivity the vault locks and asks for the PIN',
  'Буфер обмена': 'Clipboard',
  'Скопированный пароль стирается сам': 'A copied password is erased automatically',
  'Только для этого устройства': 'For this device only',
  'Мои устройства': 'My devices',
  'Личные записи на всех ваших компьютерах': 'Personal entries on all your computers',
  'Копия и перенос': 'Backup and import',
  'На случай, если компьютер сломается': 'In case the computer breaks',
  'Копия — зашифрованный файл с записями, она открывается на любом компьютере. Личные записи есть только на ваших устройствах: если устройство одно, без копии их не вернуть.':
    'A backup is an encrypted file with your entries that opens on any computer. Personal entries exist only on your devices: if you have one device, you cannot get them back without a backup.',
  Секретница: 'Sekret',
  'версия {version}': 'version {version}',
  'Обновления приходят с GitHub: программа проверяет их раз в 15 минут, ставятся по кнопке «Обновить» над списком.':
    'Updates come from GitHub: the app checks for them every 15 minutes and installs them with the “Update” button above the list.',
  'Права админа': 'Admin rights',
  'У каждого сундука свои лист и срок': 'Each vault has its own sheet and period',
  'Лист восстановления': 'Recovery sheet',
  'Передача прав админа': 'Admin handover',
  'На случай, если вы пропадёте': 'In case you disappear',
  'Есть версия {version}: кнопка «Обновить» над списком': 'Version {version} is available: the “Update” button is above the list',
  'В этом экземпляре обновления выключены': 'Updates are off in this instance',
  'Обновление уже ставится': 'The update is already being installed',
  'Не получилось проверить: нет связи с GitHub': 'Could not check: no connection to GitHub',
  'Новее версии нет': 'You have the latest version',
  'Проверить обновления': 'Check for updates',
  'минуту|минуты|минут': 'minute|minutes',
  'Блокировать через': 'Lock after',
  'Закрытие окна': 'Closing the window',
  'Крестик убирает в трей': 'Close button hides to the tray',
  'Секретница запирается и остаётся у часов, записи продолжают приходить. Вернуть окно — щелчок по значку, закрыть совсем — «Выход» в его меню.':
    'Sekret locks and stays by the clock, entries keep coming. Click the icon to bring the window back, choose “Quit” in its menu to exit.',
  'Крестик закрывает программу совсем.': 'The close button exits the app.',
  'Стирать через': 'Erase after',
  'Второй ключ лежит в хранилище ключей системы: скопированную папку без этого компьютера не открыть, даже зная пин-код.':
    'The second key is in the system’s key store: a copied folder cannot be opened without this computer, even with the PIN.',
  'Хранилища ключей в системе не нашлось, от подбора по копии файлов защищает только пин-код. Возьмите не меньше 8 случайных букв и цифр.':
    'No key store was found in the system, so only the PIN protects copied files from guessing. Use at least 8 random letters and digits.',

  // widgets/vault-header
  'Поиск ({modKey}+F)': 'Search ({modKey}+F)',
  'Слова в любом порядке: сайт, логин, комментарий, сундук, метка. Стрелки выбирают запись, Enter копирует пароль':
    'Words in any order: site, login, note, vault, label. Arrows select an entry, Enter copies the password',
  Меню: 'Menu'
}

// Ошибки ядра (core/) и программы (src-tauri/): они приходят по-русски. Места в скобках — по порядку
export const enCore: Record<string, string> = {
  // core/base.js
  'Базу без ключа шифрования открыть нельзя': 'A database cannot be opened without an encryption key',

  // core/main.js
  'Не задана папка данных': 'The data folder is not set',
  'Секретница заблокирована: нужен пин-код': 'Sekret is locked: enter the PIN',
  'Сундук на этом устройстве уже есть': 'There is already a vault on this device',
  'Сундука на этом устройстве нет': 'There is no vault on this device',
  'Пин-код уже задан': 'The PIN is already set',
  'Один из сундуков не открылся: перезапустите Секретницу, потом меняйте пин-код': 'One of the vaults did not open: restart Sekret, then change the PIN',
  'Сначала заблокируйте Секретницу': 'Lock Sekret first',
  'Запись уже здесь': 'The entry is already here',
  'Такой записи уже нет': 'This entry no longer exists',
  'У сундука нужно название': 'The vault needs a name',
  'Это код своего устройства: его вводят в «Настройках», на вкладке «Устройства»':
    'This is a code of your own device: enter it in “Settings”, on the “Devices” tab',
  'Сундук на этом устройстве есть: входить заново не нужно': 'There is a vault on this device: no need to join again',
  'Сохранять нечего: записей нет': 'Nothing to save: there are no entries',
  'Пароль копии не подходит': 'Wrong backup password',
  'Файл уже закрыт: выберите его снова': 'The file is already closed: choose it again',

  // core/own.js
  'Это не код своего устройства: он начинается с «my-»': 'This is not a code of your own device: it starts with “my-”',
  'Первый сундук убрать нельзя: в нём живёт эта Секретница': 'The first vault cannot be removed: this Sekret lives in it',
  'Вы админ этого сундука, а в нём ещё есть люди: без вас ими некому управлять. Сначала отзовите их в «Участниках»':
    'You are the admin of this vault and there are still people in it: no one could manage them without you. Revoke them in “Members” first',
  'Сундук ещё едет с другого вашего компьютера': 'The vault is still coming from your other computer',
  'Личных записей на этом устройстве нет': 'There are no personal entries on this device',
  'Этот компьютер сам ждёт подключения к другому вашему': 'This computer is itself waiting to connect to your other one',
  'Сначала дождитесь, пока этот компьютер пустят в первый сундук': 'First wait until this computer is let into the first vault',
  'Такого устройства среди ваших нет': 'There is no such device among yours',
  'Заявка уже отправлена': 'The request has already been sent',
  'Этот компьютер уже связан с другим вашим': 'This computer is already linked to your other one',
  'Сначала дождитесь подключения': 'Wait for the connection first',
  'Вас уже пустили: записи переносятся': 'You have already been let in: the entries are being moved',

  // core/pin.js
  'Пин-код — не меньше {1} знаков': 'PIN must be at least {1} characters',
  'Пин-код ещё не задан': 'The PIN is not set yet',
  'Хранилище ключей системы не отвечает, без него сундук не открыть. Разрешите доступ к нему и попробуйте снова':
    'The system’s key store does not respond, and the vault cannot be opened without it. Allow access to it and try again',
  'В хранилище ключей системы нет ключа этого сундука: папку перенесли с другого компьютера или ключ удалили':
    'The system’s key store has no key for this vault: the folder came from another computer or the key was deleted',
  'Пин-код не введён': 'The PIN was not entered',
  'Ключ сундука не расшифровался: пин-код не тот': 'The vault key was not decrypted: wrong PIN',

  // core/recovery.js
  'В листе 24 слова, а здесь {1}': 'The sheet has 24 words, but there are {1} here',
  'Слова не сходятся: проверьте, нет ли опечатки и тот ли порядок': 'The words do not match: check for typos and the order',

  // core/transfer.js
  'Пароль копии — не меньше {1} знаков': 'The backup password must be at least {1} characters',
  'Копия сделана более новой Секретницей: обновите программу': 'The backup was made by a newer Sekret: update the app',
  'Файл копии повреждён': 'The backup file is damaged',
  'Файл обрывается посередине записи: выгрузите его заново': 'The file ends in the middle of a record: export it again',
  'Файл пустой': 'The file is empty',
  'Не похоже на выгрузку паролей: нужны столбцы с паролем и с логином или сайтом':
    'This does not look like a password export: it needs a password column and a login or site column',

  // core/vault.js
  'Это приглашение старого вида: попросите у пригласившего новое': 'This is an old-style invitation: ask the person who invited you for a new one',
  'Приглашение не похоже на приглашение': 'This does not look like an invitation',
  'Вас не пустили в сундук': 'You were not let into the vault',
  'По этому приглашению уже вошли: попросите новое': 'This invitation has already been used: ask for a new one',
  'Приглашение устарело: попросите новое': 'The invitation has expired: ask for a new one',
  'Личные записи на месте: заводить заново не нужно': 'Your personal entries are safe: no need to start over',
  'Восстановление без сети невозможно': 'Recovery is not possible without a network',
  'Вход по приглашению без сети невозможен': 'Joining by invitation is not possible without a network',
  'Вход не удался: {1}': 'Could not join: {1}',
  'Отзывают админ и помощник': 'Only the admin and the assistant can revoke access',
  'Себя отозвать нельзя': 'You cannot revoke yourself',
  'Такого устройства в сундуке нет': 'There is no such device in the vault',
  'Админа отозвать нельзя': 'The admin cannot be revoked',
  'Помощника отзывает только админ': 'Only the admin can revoke the assistant',
  'Отзыв не применился': 'The revocation was not applied',
  'Срок передачи прав меняет админ': 'Only the admin can change the handover period',
  'Нет такого срока': 'There is no such period',
  'Заявить права пока нельзя: срок молчания админа не прошёл': 'You cannot request the rights yet: the admin’s silence period has not passed',
  'Заявка не применилась': 'The request was not applied',
  'Заявки нет: админ вернулся': 'There is no request: the admin is back',
  'Четырнадцать дней ещё не прошли': 'Fourteen days have not passed yet',
  'Нужен свидетель: ни один другой участник ещё не был в сети через 14 дней после заявки':
    'A witness is needed: no other member has been online since 14 days after the request',
  'Лист восстановления делает админ': 'Only the admin can make a recovery sheet',
  'Лист не записался': 'The sheet was not saved',
  'Название сундука меняет админ': 'Only the admin can rename the vault',
  'Приглашать могут админ и помощник': 'Only the admin and the assistant can invite',
  'Нет такой роли': 'There is no such role',
  'Помощника приглашает только админ': 'Only the admin can invite an assistant',
  'Устройство ещё не принято в сундук': 'The device has not been let into the vault yet',
  'Заявки уже нет: новичок отменил вход или её решили на другом устройстве':
    'The request is gone: the newcomer cancelled it or it was handled on another device',
  'Пускать могут админ и помощник': 'Only the admin and the assistant can let people in',
  'Не получилось: приглашение уже использовано': 'It did not work: the invitation has already been used',
  'Роли меняет админ': 'Only the admin can change roles',
  'Роль не поменялась': 'The role was not changed',
  'Нет записи': 'There is no such entry',
  'Такой версии в истории нет': 'There is no such version in the history',
  'Запись в корзине: сначала верните её оттуда': 'The entry is in the trash: restore it first',
  'Вас ещё не пустили в сундук': 'You have not been let into the vault yet',
  'У вас только просмотр: менять записи нельзя': 'You can only view: entries cannot be changed',
  'Навсегда удаляет только админ': 'Only the admin can delete forever',
  'Метки меняют админ и помощник': 'Only the admin and the assistant can change labels',
  'У метки нужно название': 'The label needs a name',
  'Такая метка уже есть': 'This label already exists',

  // core/vaults.js
  'Такого сундука на этом компьютере нет': 'There is no such vault on this computer',
  'Больше {1} сундуков открыть нельзя': 'You cannot open more than {1} vaults',

  // src-tauri/src/device.rs
  'ключ в хранилище повреждён': 'the key in the store is damaged',
  'хранилище вернуло другой ключ': 'the store returned a different key',

  // src-tauri/src/fit.rs
  'Размер окна — не число': 'The window size is not a number',

  // src-tauri/src/frame.rs
  'Не цвет #rrggbb: {1} {2} {3}': 'Not a #rrggbb colour: {1} {2} {3}',

  // src-tauri/src/hotkey.rs
  'Эти клавиши уже заняла другая программа: выберите другие': 'Another program already uses these keys: choose others',
  'Общие клавиши в этой системе не работают': 'Global shortcuts do not work in this system',

  // src-tauri/src/main.rs
  'Не запустилось ядро: {1}': 'The core did not start: {1}',
  'Ядро не ответило на {1}': 'The core did not respond to {1}',
  'Не похоже на адрес сайта': 'This does not look like a site address',
  'Ядро остановилось': 'The core has stopped',

  // src-tauri/src/save.rs
  'Нет окна': 'There is no window',
  'Файл записался с ошибкой: сохраните в другое место': 'The file was saved with an error: save it elsewhere',
  'Не получилось сохранить: {1}': 'Could not save: {1}',

  // src-tauri/src/update.rs
  'Новой версии нет': 'There is no new version',
  '{1} — перезапустите программу': '{1}. Restart the app'
}
