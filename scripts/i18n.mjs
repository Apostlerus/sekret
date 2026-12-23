// Проверка переводов: npm run i18n. Русский текст в коде — ключ, английский — в renderer/src/shared/i18n/en.ts.
//
// Падает, если русский текст в окне не обёрнут в t(), msg() или plural(), если для него или для ошибки ядра и программы
// нет перевода и если перевод уже никому не нужен. Подставляемые места ошибок названы по порядку: 'Нет запроса: {1}'.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const RU = /[А-Яа-яЁё]/
// Витрина и образец — для разработки; в search.ts русские буквы — раскладка клавиатуры
const SKIP = /shared\/i18n\/|sample\.ts$|app\/kit\.tsx$|pages\/ui-kit\/|model\/search\.ts$/

const files = (dir, ext) =>
  fs
    .readdirSync(path.join(ROOT, dir), { recursive: true })
    .map((f) => path.posix.join(dir, String(f).replaceAll('\\', '/')))
    .filter((f) => ext.test(f) && !SKIP.test(f))
    .sort()
const parse = (file) => {
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : file.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS
  return ts.createSourceFile(file, fs.readFileSync(path.join(ROOT, file), 'utf8'), ts.ScriptTarget.Latest, true, kind)
}
const isText = (x) => ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x)

// Окно: ключ → файл, где он встретился первым
const ui = new Map()
const bare = []
for (const file of files('renderer/src', /\.tsx?$/)) {
  const sf = parse(file)
  const report = (x, text) => bare.push(`${file}:${sf.getLineAndCharacterOfPosition(x.getStart()).line + 1}  ${text.trim().slice(0, 80)}`)
  const visit = (x) => {
    if (ts.isCallExpression(x)) {
      const name = x.expression.getText()
      if (name.startsWith('console.')) return
      // tr() переводит ошибки: ключ у них в enCore
      if (name === 'tr' && x.arguments[0] && isText(x.arguments[0])) return
      if ((name === 't' || name === 'msg') && x.arguments[0] && isText(x.arguments[0])) {
        const key = x.arguments[0].text
        if (RU.test(key) && !ui.has(key)) ui.set(key, file)
        x.arguments.slice(1).forEach(visit)
        return
      }
      if (name === 'plural') {
        const key = x.arguments
          .slice(1)
          .map((a) => a.text)
          .join('|')
        if (!ui.has(key)) ui.set(key, file)
        visit(x.arguments[0])
        return
      }
    }
    // Ошибка в самом коде окна, людям её не показывают
    if (ts.isNewExpression(x) && x.expression.getText() === 'Error') return
    if (isText(x) && RU.test(x.text)) report(x, x.text)
    if (ts.isTemplateExpression(x) && [x.head, ...x.templateSpans.map((s) => s.literal)].some((p) => RU.test(p.text))) report(x, x.getText())
    if (ts.isJsxText(x) && RU.test(x.text)) report(x, x.text)
    ts.forEachChild(x, visit)
  }
  visit(sf)
}

// Ядро и программа: тексты ошибок
const errors = new Map()
const add = (key, file) => RU.test(key) && !errors.has(key) && errors.set(key, file)
const flat = (x, next) => {
  if (isText(x)) return x.text
  if (ts.isParenthesizedExpression(x)) return flat(x.expression, next)
  if (ts.isTemplateExpression(x)) return x.head.text + x.templateSpans.map((s) => flat(s.expression, next) + s.literal.text).join('')
  if (ts.isBinaryExpression(x) && x.operatorToken.kind === ts.SyntaxKind.PlusToken) return flat(x.left, next) + flat(x.right, next)
  return `{${next()}}`
}
const text = (x) => {
  let n = 0
  return flat(x, () => ++n)
}
for (const file of files('core', /\.js$/)) {
  const visit = (x) => {
    if (ts.isNewExpression(x) && x.expression.getText() === 'Error' && x.arguments?.[0]) add(text(x.arguments[0]), file)
    // Почему не пустили по приглашению (vault.js)
    if (ts.isVariableDeclaration(x) && x.name.getText() === 'REJECTED') x.initializer.properties.forEach((p) => add(text(p.initializer), file))
    if (ts.isBinaryExpression(x) && x.left.getText() === 'this.rejected' && ts.isBinaryExpression(x.right)) add(text(x.right.right), file)
    ts.forEachChild(x, visit)
  }
  visit(parse(file))
}
for (const file of files('src-tauri/src', /\.rs$/)) {
  const source = fs.readFileSync(path.join(ROOT, file), 'utf8')
  const found = /(?:Err\(|ok_or\(|map_err\(\|[^|]*\| |"error": )(?:format!\()?"([^"]+)"/g
  for (const [, message] of source.matchAll(found)) {
    let n = 0
    add(
      message.replace(/\{\}/g, () => `{${++n}}`),
      file
    )
  }
}

if (process.argv[2] === '--list') {
  fs.writeFileSync(process.argv[3], JSON.stringify({ ui: [...ui], errors: [...errors] }, null, 1))
  console.log(`в окне ${ui.size}, ошибок ${errors.size}, без обёртки ${bare.length}`)
  if (bare.length > 0) console.log(bare.join('\n'))
  process.exit()
}

const source = ts.transpile(fs.readFileSync(path.join(ROOT, 'renderer/src/shared/i18n/en.ts'), 'utf8'), {
  module: ts.ModuleKind.ESNext,
  target: ts.ScriptTarget.ESNext
})
const { en, enCore } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))
const holes = (s) =>
  [...s.matchAll(/\{\w+\}/g)]
    .map((m) => m[0])
    .sort()
    .join()
const problems = [
  ...bare.map((x) => 'не обёрнуто в t(): ' + x),
  ...[...ui].filter(([key]) => !(key in en)).map(([key, file]) => `нет перевода: ${file}  ${key}`),
  ...[...errors].filter(([key]) => !(key in enCore)).map(([key, file]) => `нет перевода ошибки: ${file}  ${key}`),
  ...Object.keys(en)
    .filter((key) => !ui.has(key))
    .map((key) => 'лишний перевод: ' + key),
  ...Object.keys(enCore)
    .filter((key) => !errors.has(key))
    .map((key) => 'лишний перевод ошибки: ' + key),
  ...Object.entries({ ...en, ...enCore })
    .filter(([key, value]) => holes(key) !== holes(value))
    .map(([key]) => 'не сходятся {места}: ' + key),
  ...Object.entries({ ...en, ...enCore })
    .filter(([, value]) => RU.test(value))
    .map(([, value]) => 'русские буквы в переводе: ' + value)
]
if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`Переводы на месте: ${ui.size} текстов окна, ${errors.size} ошибок`)
