import fs from 'node:fs'
const root = 'design/i18n'
const keys = JSON.parse(fs.readFileSync(`${root}/translation-keys.json`, 'utf8'))
const catalog = {}
for (const file of fs.readdirSync(`${root}/batches`).filter((name) => name.endsWith('.json')).sort()) {
  const values = JSON.parse(fs.readFileSync(`${root}/batches/${file}`, 'utf8'))
  for (const [index, translation] of Object.entries(values)) {
    if (translation === null) continue
    if (!keys[Number(index)] || typeof translation !== 'string') throw new Error(`Invalid entry ${file}:${index}`)
    catalog[keys[Number(index)].replace(/\s+/g, ' ').trim()] = translation
  }
}
if (fs.existsSync(`${root}/overrides.json`)) Object.assign(catalog, JSON.parse(fs.readFileSync(`${root}/overrides.json`, 'utf8')))
fs.writeFileSync('src/i18n/ko.json', JSON.stringify(catalog, null, 2) + '\n')
console.log(`${Object.keys(catalog).length} Korean translations merged.`)
