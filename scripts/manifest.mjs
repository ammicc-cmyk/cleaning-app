// Список файлов сборки с SHA-256 (формат sha256sum). Сервер скачивает сайт по этому списку
// и проверяет каждый файл, поэтому ему не нужны ни ключи, ни доступ к GitHub.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const dist = 'dist', out = 'files.sha256'
const walk = (d) => readdirSync(d, { withFileTypes: true })
  .flatMap((e) => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)])

const lines = walk(dist)
  .map((f) => relative(dist, f).split(sep).join('/'))
  .filter((p) => p !== out)
  .sort()
  .map((p) => {
    if (!/^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(p) || p.includes('..')) throw new Error(`Недопустимое имя файла: ${p}`)
    return `${createHash('sha256').update(readFileSync(join(dist, p))).digest('hex')}  ${p}`
  })
writeFileSync(join(dist, out), lines.join('\n') + '\n')
console.log(`${out}: ${lines.length} файлов`)
