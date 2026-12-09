import { parse } from '@babel/parser'
import fs from 'node:fs'
import path from 'node:path'

const files = JSON.parse(fs.readFileSync('design/i18n/active-files.json', 'utf8'))
const translatedAttributes = new Set(['aria-label', 'aria-valuetext', 'alt', 'title', 'placeholder'])
const entries = new Set()

function cleanJSX(text) {
  const lines = text.split(/\r\n|\n|\r/)
  const last = lines.reduce((index, line, i) => /[^ \t]/.test(line) ? i : index, 0)
  return lines.map((line, i) => {
    let value = line.replace(/\t/g, ' ')
    if (i !== 0) value = value.replace(/^ +/, '')
    if (i !== lines.length - 1) value = value.replace(/ +$/, '')
    return value && i !== last ? value + ' ' : value
  }).join('')
}

for (const file of files.filter((file) => file.endsWith('.jsx'))) {
  const source = fs.readFileSync(file, 'utf8')
  if (/import .*\btr\b.*from .*locale/.test(source)) continue
  const ast = parse(source, { sourceType: 'module', plugins: ['jsx'] })
  const edits = []
  function wrap(expression) {
    if (['JSXElement', 'JSXFragment', 'ArrowFunctionExpression', 'FunctionExpression', 'NumericLiteral', 'BooleanLiteral', 'NullLiteral', 'JSXEmptyExpression'].includes(expression.type)) return
    if (expression.type === 'CallExpression' && expression.callee.type === 'MemberExpression' && expression.callee.property.name === 'map') return
    if (expression.type === 'TemplateLiteral') {
      const key = expression.quasis.map((part, i) => part.value.cooked + (i < expression.expressions.length ? `{${i}}` : '')).join('')
      entries.add(key)
      edits.push({start: expression.start, end: expression.end, value: `tr(${JSON.stringify(key)}, [${expression.expressions.map((part) => source.slice(part.start, part.end)).join(', ')}])`})
      return
    }
    edits.push({start: expression.start, end: expression.start, value: 'tr('})
    edits.push({start: expression.end, end: expression.end, value: ')'})
  }
  function walk(node, parent) {
    if (!node || typeof node !== 'object') return
    if (node.type === 'JSXText') {
      const text = cleanJSX(node.value)
      if (text.trim()) {
        entries.add(text.trim())
        edits.push({start: node.start, end: node.end, value: `{tr(${JSON.stringify(text)})}`})
      }
    }
    if (node.type === 'JSXAttribute' && translatedAttributes.has(node.name?.name)) {
      if (node.value?.type === 'StringLiteral') {
        entries.add(node.value.value)
        edits.push({start: node.value.start, end: node.value.end, value: `{tr(${JSON.stringify(node.value.value)})}`})
      } else if (node.value?.type === 'JSXExpressionContainer') wrap(node.value.expression)
    }
    if (node.type === 'JSXExpressionContainer' && parent?.type !== 'JSXAttribute') wrap(node.expression)
    if (node.type === 'JSXElement' && node.openingElement.name.name === 'option' &&
        !node.openingElement.attributes.some((a) => a.name?.name === 'value')) {
      const children = node.children.filter((child) => child.type !== 'JSXText' || child.value.trim())
      if (children.length === 1) {
        const child = children[0]
        const value = child.type === 'JSXText' ? JSON.stringify(cleanJSX(child.value)) : source.slice(child.expression.start, child.expression.end)
        edits.push({start: node.openingElement.end - 1, end: node.openingElement.end - 1, value: ` value={${value}}`})
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (['loc', 'start', 'end', 'extra', 'comments', 'tokens'].includes(key)) continue
      if (Array.isArray(value)) value.forEach((child) => walk(child, node))
      else if (value && typeof value === 'object') walk(value, node)
    }
  }
  walk(ast)
  if (!edits.length) continue
  let updated = source
  for (const edit of edits.sort((a, b) => b.start - a.start || b.end - a.end)) {
    updated = updated.slice(0, edit.start) + edit.value + updated.slice(edit.end)
  }
  let relative = path.relative(path.dirname(file), 'src/locale').replaceAll('\\', '/')
  if (!relative.startsWith('.')) relative = './' + relative
  updated = `import { tr } from '${relative}'\n` + updated
  parse(updated, { sourceType: 'module', plugins: ['jsx'] })
  fs.writeFileSync(file, updated)
  console.log(`${file}: ${edits.length} presentation edits`)
}
fs.writeFileSync('design/i18n/presentation-keys.json', JSON.stringify([...entries], null, 2))
