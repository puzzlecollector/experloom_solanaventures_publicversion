import { readFile, readdir, writeFile } from 'node:fs/promises'
import { parse } from '@babel/parser'
const root = new URL('../', import.meta.url)
const catalogs = {}
for (const name of ['ko.json','marketplace.ko.json','live.ko.json']) {
  try { Object.assign(catalogs, JSON.parse(await readFile(new URL('src/i18n/' + name, root), 'utf8'))) } catch (e) { if (e.code !== 'ENOENT') throw e }
}
const norm = value => value.replace(/\s+/g, ' ').trim()
const known = new Set(Object.keys(catalogs).map(k => norm(k).toLowerCase())), found = new Set()
const add = value => { const k = norm(value); if (/[a-zA-Z]{2}/.test(k) && !known.has(k.toLowerCase()) && k.length > 1) found.add(k) }
function strings(node) {
  if (!node || typeof node !== 'object') return
  if (node.type === 'StringLiteral') add(node.value)
  else if (node.type === 'ConditionalExpression') { strings(node.consequent); strings(node.alternate) }
}
function walk(node) {
  if (!node || typeof node !== 'object') return
  if (node.type === 'CallExpression' && ['tr','notify','setError'].includes(node.callee?.name)) strings(node.arguments[0])
  if (node.type === 'CallExpression' && node.callee?.name === 'fail') strings(node.arguments[1])
  if (node.type === 'NewExpression' && node.callee?.name === 'Error') strings(node.arguments[0])
  if (node.type === 'JSXAttribute' && ['label','title','text','hint','description','action','placeholder'].includes(node.name?.name)) strings(node.value)
  if (node.type === 'StringLiteral' && /^[A-Z][a-z]+(?: [a-zA-Z]+){2,}[.!?]$/.test(node.value)) add(node.value)
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) value.forEach(walk)
    else if (value && typeof value === 'object') walk(value)
  }
}
async function scan(directory) {
  for (const entry of await readdir(new URL(directory, root), { withFileTypes: true })) {
    const path = directory + '/' + entry.name
    if (entry.isDirectory()) await scan(path)
    else if (/\.(jsx?|mjs)$/.test(entry.name)) walk(parse(await readFile(new URL(path, root), 'utf8'), { sourceType: 'module', plugins: ['jsx'] }))
  }
}
await scan('src'); await scan('backend')
const changes = JSON.parse(await readFile(new URL('.local/devnet/copy-changes.json', root), 'utf8'))
Object.values(changes).forEach(value => add(value.replaceAll('ERC-20','SPL Token')))
const list = [...found].sort((a,b) => a.localeCompare(b))
await writeFile(new URL('.local/devnet/translation-keys.json', root), JSON.stringify(list, null, 2))
console.log('Missing English-to-Korean strings:', list.length)
