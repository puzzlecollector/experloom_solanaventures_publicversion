import fs from 'node:fs'
const keys = JSON.parse(fs.readFileSync('.local/devnet/translation-keys.json', 'utf8'))
const catalog = {}
const found = new Set()
for (let part = 1; part <= 4; part++) {
  for (const line of fs.readFileSync(`scripts/korean-devnet-${part}.tsv`, 'utf8').trim().split(/\r?\n/)) {
    const split = line.indexOf('\t')
    const index = Number(line.slice(0, split))
    const value = line.slice(split + 1).trim()
    if (split < 1 || !Number.isInteger(index) || !keys[index] || !value || found.has(index)) throw new Error(`Invalid translation index ${index}`)
    found.add(index)
    catalog[keys[index].replace(/\s+/g, ' ').trim()] = value
  }
}
if (found.size !== keys.length) throw new Error(`Incomplete catalog: ${found.size}/${keys.length}`)
fs.writeFileSync('src/i18n/live.ko.json', JSON.stringify(catalog, null, 2) + '\n')
console.log(`Wrote ${found.size} Korean translations.`)
