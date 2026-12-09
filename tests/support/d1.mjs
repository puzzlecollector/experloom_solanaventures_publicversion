import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
export function testDatabase(path = ':memory:') {
  const db = new DatabaseSync(path)
  const migrations = new URL('../../migrations/', import.meta.url)
  for (const name of readdirSync(migrations).filter(name => name.endsWith('.sql')).sort()) db.exec(readFileSync(new URL(name, migrations), 'utf8'))
  class Statement {
    constructor(text, values = []) { this.text = text; this.values = values }
    bind(...values) { return new Statement(this.text, values) }
    async first() { return db.prepare(this.text).get(...this.values) || null }
    async all() { return { results: db.prepare(this.text).all(...this.values), success: true } }
    async run() { const r = db.prepare(this.text).run(...this.values); return { success: true, meta: { changes: r.changes, last_row_id: r.lastInsertRowid } } }
  }
  return { prepare: text => new Statement(text), async batch(statements) {
    db.exec('BEGIN IMMEDIATE')
    try { const result = []; for (const stmt of statements) result.push(await stmt.run()); db.exec('COMMIT'); return result }
    catch (error) { db.exec('ROLLBACK'); throw error }
  }, close: () => db.close(), raw: db }
}
