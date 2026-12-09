import { parse } from '@babel/parser'
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const files = new Set()
function visit(file) {
  if (files.has(file)) return
  files.add(file)
  const source = fs.readFileSync(file, 'utf8')
  const tree = parse(source, { sourceType: 'module', plugins: ['jsx'] })
  for (const node of tree.program.body) {
    if (!node.source?.value.startsWith('.')) continue
    const base = path.resolve(path.dirname(file), node.source.value)
    const next = [base, `${base}.js`, `${base}.jsx`].find((item) =>
      /\.(js|jsx)$/.test(item) && fs.existsSync(item),
    )
    if (next) visit(next)
  }
}
visit(path.join(root, 'src/main.jsx'))
const catalog = new Map()
export function cleanJSX(text) {
  const lines = text.split(/\r\n|\n|\r/)
  const last = lines.reduce((index, line, i) => /[^ \t]/.test(line) ? i : index, 0)
  return lines.map((line, i) => {
    let value = line.replace(/\t/g, ' ')
    if (i !== 0) value = value.replace(/^ +/, '')
    if (i !== lines.length - 1) value = value.replace(/ +$/, '')
    return value && i !== last ? value + ' ' : value
  }).join('')
}
for (const file of files) {
  const source = fs.readFileSync(file, 'utf8')
  const ast = parse(source, { sourceType: 'module', plugins: ['jsx'] })
  function walk(node, parent) {
    if (!node || typeof node !== 'object') return
    if (node.type === 'JSXText' || node.type === 'StringLiteral') {
      const value = node.type === 'JSXText' ? cleanJSX(node.value) : node.value
      const candidate = value.trim().replace(/\s+/g, ' ')
      const key = parent?.type === 'ObjectProperty' && parent.key === node && !parent.computed
      const technical = parent?.type === 'ImportDeclaration' || key ||
        (parent?.type === 'JSXAttribute' && !['title', 'placeholder', 'alt', 'aria-label', 'aria-valuetext', 'label', 'text', 'description', 'name'].includes(parent.name?.name))
      if (/[a-zA-Z]{2}/.test(candidate) && !technical &&
          !/^(?:\.|\/|#|0x|https?:|[A-Za-z]+\/)/.test(candidate) &&
          !/^[a-z0-9_.:-]+$/.test(candidate)) {
        if (!catalog.has(candidate)) catalog.set(candidate, [])
        catalog.get(candidate).push(`${path.relative(root, file).replaceAll('\\', '/')}:${node.loc.start.line}`)
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (['loc', 'start', 'end', 'extra', 'comments', 'tokens'].includes(key)) continue
      if (Array.isArray(value)) value.forEach((child) => walk(child, node))
      else if (value && typeof value === 'object') walk(value, node)
    }
  }
  walk(ast)
}
fs.mkdirSync('design/i18n', { recursive: true })
fs.writeFileSync('design/i18n/source-inventory.json', JSON.stringify(Object.fromEntries(catalog), null, 2))
fs.writeFileSync('design/i18n/active-files.json', JSON.stringify([...files].map((p) => path.relative(root, p).replaceAll('\\', '/')), null, 2))
console.log(`${files.size} active modules, ${catalog.size} potential text entries.`)
