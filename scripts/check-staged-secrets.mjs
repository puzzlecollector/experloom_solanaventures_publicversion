// Scan the exact staged tree before sharing. Never display matched values.
import { readFile, readdir, stat } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
const git = args => {
  const result = spawnSync('git', args, { windowsHide: true, maxBuffer: 40 * 1024 * 1024 })
  if (result.status !== 0) throw new Error('Git index read failed.')
  return result.stdout
}
const paths = git(['ls-files','-z']).toString('utf8').split('\0').filter(Boolean)
if (!paths.length) throw new Error('Stage the intended source files first.')
const known = new Set()
const add = value => {
  if (typeof value === 'string' && value.length >= 16 && !value.startsWith('replace_')) {
    known.add(value)
    if (value.startsWith('https://')) {
      for (const query of new URL(value).searchParams.values()) if (query.length >= 16 && !query.startsWith('replace_')) known.add(query)
    }
  }
}
for (const path of (await readdir('.')).filter(name => (name.startsWith('.env') || name === '.dev.vars') && !name.endsWith('.example'))) {
  if (!(await stat(path)).isFile()) continue
  for (const line of (await readFile(path,'utf8')).split(/\r?\n/)) {
    const match = line.match(/^\s*(FAL_KEY|PINATA_JWT|SOLANA_RPC_URL|SOLANA_PAYER_SEED|SOLANA_ESCROW_SEED|FILE_ENCRYPTION_KEY|ADMIN_TOKEN)\s*=\s*(.+?)\s*$/)
    if (match) add(match[2].replace(/^['"]|['"]$/g,''))
  }
}
try {
  const local = JSON.parse(await readFile('.local/devnet/secrets.json','utf8'))
  for (const key of ['payer','escrow','mint','company','encryptionKey','adminToken']) add(local[key])
  for (const seed of local.creators || []) add(seed)
} catch (error) { if (error.code !== 'ENOENT') throw error }
const signatures = [
  /fal_sk_[A-Za-z0-9]{15,}/,
  /gh[pousr]_[A-Za-z0-9]{25,}/,
  /github_pat_[A-Za-z0-9_]{30,}/,
  /eyJ[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}/,
  /api-key=[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/i,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
]
const problems = [], textPaths = [], binaryExtensions = /\.(mp4|webm|mov|mp3|wav|jpg|jpeg|png|webp|gif|ico|woff2?|ttf|otf|pdf|zip)$/i
let totalBytes = 0, largest = { path: '', bytes: 0 }
for (const path of paths) {
  if (/(^|\/)(?:\.local|\.wrangler|node_modules|test-results|dist)(\/|$)/.test(path)
    || /(^|\/)(?:\.env(?:\..*)?|\.dev\.vars(?:\..*)?|secrets\.json|.*-keypair\.json)$/.test(path) && !/\.example$/.test(path)) problems.push({ path, reason:'private/generated path staged' })
  const bytes = git(['show',':' + path])
  totalBytes += bytes.length
  if (bytes.length > largest.bytes) largest = { path, bytes: bytes.length }
  if (bytes.length >= 100 * 1024 * 1024) problems.push({ path, reason:'exceeds GitHub individual-file limit' })
  if (binaryExtensions.test(path)) continue
  textPaths.push(path)
  const content = bytes.toString('utf8')
  if (signatures.some(pattern => pattern.test(content)) || [...known].some(value => content.includes(value))) problems.push({ path, reason:'credential-shaped or known private value' })
}
console.log(JSON.stringify({ stagedFiles:paths.length, textFilesScanned:textPaths.length, totalBytes, largest, knownPrivateValuesChecked:known.size, valuesDisplayed:false, problems },null,2))
if (problems.length) process.exitCode=1
