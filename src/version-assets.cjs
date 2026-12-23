// Run from the project root. Only rewrite local asset URLs, never external links.
const { readFileSync, writeFileSync, readdirSync, existsSync } = require('node:fs')
const { resolve, dirname, relative } = require('node:path')
const { createHash } = require('node:crypto')
const versions = new Map()
const check = process.argv.includes('--check')
for (const dir of ['.', 'zh-hant', 'ko']) {
  for (const name of readdirSync(dir).filter(n => n.endsWith('.html'))) {
    const page = resolve(dir, name)
    const html = readFileSync(page, 'utf8')
    const updated = html.replace(/(["'(])((?:https:\/\/snapenglishapp\.com)?\/?(?:[\w-]+\/)*[\w.-]+\.(?:css|js|webp|png|svg|mp4))(?:\?v=[\w.-]+)?(?=["')])/g,
      (match, quote, url) => {
        const path = url.replace(/^https:\/\/snapenglishapp\.com/, '')
        const file = path.startsWith('/') ? resolve(path.slice(1)) : resolve(dirname(page), path)
        if (!existsSync(file)) throw new Error('Missing asset ' + file)
        if (!versions.has(file)) {
          versions.set(file, createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 12))
        }
        return quote + url + '?v=' + versions.get(file)
      })
    if (html === updated) continue
    console.log(relative('.', page))
    if (check) process.exitCode = 1
    else writeFileSync(page, updated)
  }
}
