import { readFile, writeFile } from 'node:fs/promises'
import { createHash, randomUUID } from 'node:crypto'
import { partiallySignTransaction, getTransactionEncoder, getTransactionDecoder } from '@solana/kit'
import { signerFromSeed, b64, unb64 } from '../backend/chain.mjs'

const origin = new URL(process.env.EXPERLOOM_SEED_ORIGIN || 'http://127.0.0.1:8788').origin
if (!['127.0.0.1','localhost','experloom-v5.pages.dev','devnet.experloom-v5.pages.dev'].includes(new URL(origin).hostname)) throw new Error('Refusing to send deployment credentials to an unrecognized origin.')
const env = JSON.parse(await readFile(new URL('../.local/devnet/cloudflare-secrets.json', import.meta.url), 'utf8'))
const secret = JSON.parse(await readFile(new URL('../.local/devnet/secrets.json', import.meta.url), 'utf8'))
const pub = JSON.parse(await readFile(new URL('../.local/devnet/public.json', import.meta.url), 'utf8'))
const directory = new URL('../.local/devnet/sample-data/', import.meta.url)
const samples = JSON.parse(await readFile(new URL('manifest.json', directory), 'utf8'))
const journalPath = new URL('../.local/devnet/seed-' + createHash('sha256').update(origin).digest('hex').slice(0,12) + '.json', import.meta.url)
let journal = {}, cookie = ''
try { journal = JSON.parse(await readFile(journalPath, 'utf8')) } catch (error) { if (error.code !== 'ENOENT') throw error }
const save = () => writeFile(journalPath, JSON.stringify(journal, null, 2), { mode: 0o600 })
async function api(path, { body, headers = {}, raw = false, admin = false } = {}) {
  const response = await fetch(origin + '/api/' + path, { method: body === undefined ? 'GET' : 'POST',
    headers: { 'X-Experloom-Client': '1', Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...(admin ? { Authorization: 'Bearer ' + env.ADMIN_TOKEN } : {}), ...(body !== undefined && !raw ? { 'Content-Type': 'application/json' } : {}), ...headers },
    ...(body === undefined ? {} : { body: raw ? body : JSON.stringify(body) }), signal: AbortSignal.timeout(110000),
  })
  const updated = response.headers.get('set-cookie')
  if (updated) cookie = updated.split(';')[0]
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Backend did not return JSON: ' + response.status)
  const data = await response.json()
  if (!response.ok) throw new Error(path + ': ' + (data.error || response.status))
  return data
}
const health = await api('health')
if (health.network !== 'solana:devnet' || health.storage !== 'encrypted-ipfs' || health.token.mint !== pub.mint) throw new Error('Server is not configured for this devnet/IPFS deployment.')
for (const [index, profile] of samples.creators.entries()) await api('admin/seed-user', { admin: true, body: { ...profile, address: pub.creators[index] } })
await api('admin/seed-user', { admin: true, body: { ...samples.company, address: pub.company } })
const initial = await api('state')
const existingAssets = new Set(initial.experiences.map(item => item.id))
for (const entry of samples.datasets) {
  if (existingAssets.has(entry.asset.id)) { console.log('Existing sample: ' + entry.asset.id); continue }
  const owner = pub.creators[entry.creatorIndex], files = []
  for (const source of entry.files) {
    const key = 'file:' + entry.asset.id + ':' + source.sha256
    if (!journal[key]) {
      const bytes = await readFile(new URL(source.path, directory))
      if (createHash('sha256').update(bytes).digest('hex') !== source.sha256) throw new Error('Sample content changed: ' + source.path)
      journal[key] = await api('admin/seed-file', { admin: true, raw: true, body: bytes, headers: { 'Content-Type': source.type, 'X-File-Name': encodeURIComponent(source.name), 'X-Sample-Owner': owner } })
      await save()
    }
    files.push(journal[key])
  }
  const asset = await api('admin/seed-asset', { admin: true, body: { owner, asset: { ...entry.asset, files } } })
  journal['asset:' + asset.id] = { id: asset.id, cid: asset.contentReference }; await save()
  console.log(JSON.stringify({ sample: asset.id, encryptedFiles: asset.files.length, cid: asset.contentReference, actualPinnedBytes: asset.files.reduce((sum,file)=>sum+file.size,0) }))
}
if (!process.argv.includes('--assets-only')) {
  if (!health.paymentsReady) throw new Error('LIVD is not deployed yet. Samples are saved; rerun after deployment for task funding.')
  const signer = await signerFromSeed(secret.company)
  const challenge = await api('auth/challenge', { body: { address: pub.company } })
  const signature = new Uint8Array(await crypto.subtle.sign('Ed25519', signer.keyPair.privateKey, new TextEncoder().encode(challenge.message)))
  await api('auth/verify', { body: { id: challenge.id, address: pub.company, signature: b64(signature) } })
  for (const task of samples.tasks) {
    await api('admin/seed-task', { admin: true, body: { owner: pub.company, task } })
    const state = await api('state')
    const present = state.requests.find(value => value.id === task.id)
    if (present?.status === 'open') { console.log('Funded sample task: ' + task.id); continue }
    const key = 'funding:' + task.id
    if (!journal[key]) { journal[key] = { requestKey: randomUUID() }; await save() }
    let operation = journal[key].operationId ? await api('operations/' + journal[key].operationId) : await api('operations', { headers: { 'Idempotency-Key': journal[key].requestKey }, body: { kind: 'fund-task', taskId: task.id } })
    journal[key].operationId = operation.id; await save()
    if (operation.status === 'failed') { journal[key] = { requestKey: randomUUID() }; await save(); throw new Error('Expired task funding operation; rerun to retry ' + task.id) }
    if (operation.status === 'prepared') {
      const transaction = await partiallySignTransaction([signer.keyPair], getTransactionDecoder().decode(unb64(operation.wire)))
      operation = await api('operations/' + operation.id + '/submit', { body: { wire: b64(getTransactionEncoder().encode(transaction)) } })
    } else if (operation.status === 'submitted') operation = await api('operations/' + operation.id + '/submit', { body: {} })
    for (let attempt=0; attempt<50 && !['confirmed','failed'].includes(operation.status); attempt++) {
      await new Promise(resolve => setTimeout(resolve, 1800))
      operation = await api('operations/' + operation.id)
    }
    if (operation.status !== 'confirmed') throw new Error('Funding remains pending. Rerun to resume ' + task.id)
    journal[key].signature = operation.signature; await save()
    console.log(JSON.stringify({ task: task.id, fundedTestLIVD: operation.amount, explorerUrl: operation.explorerUrl }))
  }
}
const final = await api('state')
await writeFile('test-results/devnet/seed-' + (origin.includes('pages.dev') ? 'public' : 'local') + '.json', JSON.stringify({ origin, checkedAt: new Date().toISOString(), syntheticSamples: true, sampleAssets: final.experiences.filter(item=>item.synthetic).length, fundedSampleTasks: final.requests.filter(item=>item.synthetic && item.status === 'open').length, mint: pub.mint, datasetCIDs: final.experiences.filter(item=>item.synthetic).map(item=>({ id:item.id,cid:item.contentReference,files:item.files.length })) }, null, 2))
console.log(JSON.stringify({ complete: true, origin, assets: final.experiences.length, fundedTasks: final.requests.filter(task=>task.status==='open').length, realDevnet: true, realIPFS: true }))
