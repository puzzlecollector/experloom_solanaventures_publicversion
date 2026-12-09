import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { CID } from 'multiformats/cid'
import { sha256 } from 'multiformats/hashes/sha2'
import { getTransactionDecoder, getTransactionEncoder, partiallySignTransaction, getBase58Decoder } from '@solana/kit'
import { testDatabase } from './support/d1.mjs'
import { signerFromSeed, b64, unb64, tokenUnits, prepareTransfer, validateSignedWire, digest } from '../backend/chain.mjs'
import { prepareOperation, broadcastOperation, reconcile } from '../backend/operations.mjs'
import { challenge, verifyLogin, row, run, id, now } from '../backend/security.mjs'
import { applyToTask, reviewApplication, createTask, createAsset, snapshot } from '../backend/catalog.mjs'
import { fileAccess, storeEncryptedFile, downloadFile, deleteDraft, validateFiles } from '../backend/storage.mjs'
import { handleRequest } from '../backend/index.mjs'

async function fixture() {
  const secrets = Array.from({ length: 5 }, () => b64(randomBytes(32)))
  const signers = await Promise.all(secrets.map(signerFromSeed))
  const [payer, escrow, buyer, seller, contributor] = signers
  const env = { DB: testDatabase(), SOLANA_NETWORK: 'devnet', SOLANA_PAYER_SEED: secrets[0], SOLANA_ESCROW_SEED: secrets[1], TREASURY_ADDRESS: payer.address, ESCROW_ADDRESS: escrow.address, LIVD_MINT: getBase58Decoder().decode(randomBytes(32)), FILE_ENCRYPTION_KEY: b64(randomBytes(32)) }
  env.DEPLOYMENT_READY = 'true'
  env.PINATA_JWT = 'isolated-test-fixture-only'
  for (const [i, signer] of signers.entries()) await run(env.DB, 'INSERT INTO users(address,profile,created_at) VALUES(?,?,?)', signer.address, JSON.stringify({ name: 'Account ' + i }), now())
  const status = new Map(), wires = new Map()
  const pins = new Map(), providerPins = new Map()
  let onDelete
  let height = 100, available = '1000000000000'
  const originalFetch = globalThis.fetch
  globalThis.fetch = async (url, options) => {
    if (String(url) === 'https://uploads.pinata.cloud/v3/files') {
      assert.equal(options.body.get('network'), 'public')
      const bytes = new Uint8Array(await options.body.get('file').arrayBuffer())
      const cid = CID.createV1(0x55, await sha256.digest(bytes)).toString(), providerId = id('pin-')
      pins.set(cid, bytes); providerPins.set(providerId, cid)
      return Response.json({ data: { cid, id: providerId } })
    }
    if (String(url).startsWith('https://gateway.pinata.cloud/ipfs/')) {
      const bytes = pins.get(String(url).split('/').at(-1))
      return bytes ? new Response(bytes) : new Response(null, { status: 404 })
    }
    if (String(url).startsWith('https://api.pinata.cloud/v3/files/')) {
      if (onDelete) await onDelete()
      pins.delete(providerPins.get(String(url).split('/').at(-1)))
      return new Response(null, { status: 204 })
    }
    assert.equal(String(url), 'https://api.devnet.solana.com', 'Only devnet RPC may be used')
    const { method, params } = JSON.parse(options.body)
    let result
    if (method === 'getGenesisHash') result = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
    else if (method === 'getLatestBlockhash') result = { value: { blockhash: getBase58Decoder().decode(randomBytes(32)), lastValidBlockHeight: height + 150 } }
    else if (method === 'getTokenAccountsByOwner') result = { value: [{ account: { data: { parsed: { info: { tokenAmount: { amount: available } } } } } }] }
    else if (method === 'sendTransaction') {
      const tx = getTransactionDecoder().decode(unb64(params[0]))
      result = getBase58Decoder().decode(tx.signatures[payer.address])
      wires.set(result, params[0]); status.set(result, { err: null, confirmationStatus: 'confirmed' })
    } else if (method === 'getSignatureStatuses') result = { value: params[0].map(signature => status.get(signature) || null) }
    else if (method === 'getBlockHeight') result = height
    else throw new Error('Unexpected RPC method: ' + method)
    return Response.json({ jsonrpc: '2.0', id: 1, result })
  }
  const user = async signer => row(env.DB, 'SELECT * FROM users WHERE address=?', signer.address)
  const sign = async (op, signer) => b64(getTransactionEncoder().encode(await partiallySignTransaction([signer.keyPair], getTransactionDecoder().decode(unb64(op.wire)))))
  const finalize = async opId => {
    const op = await row(env.DB, 'SELECT * FROM operations WHERE id=?', opId)
    status.set(op.signature, { err: null, confirmationStatus: 'finalized' })
    return reconcile(env, op)
  }
  const asset = async () => {
    const assetId = id('exp-')
    const data = { title: 'A fictional road experience', contributor: 'Sample creator', image: '/media/city.webp', category: 'Driving data', allowedLicenses: ['ownership','research','commercial','evaluation'], files: [], sample: { situation: 'Synthetic example' } }
    await run(env.DB, 'INSERT INTO assets(id,creator,owner,data,price_units,content_cid,created_at) VALUES(?,?,?,?,?,?,?)', assetId, seller.address, seller.address, JSON.stringify(data), '2500000', 'bafkrei-sample-fixture-only', now())
    return assetId
  }
  const fundedTask = async () => {
    const task = await createTask(env, await user(buyer), { title: 'A small teaching experience task', team: 'Test AI team', description: 'Describe a fictional everyday decision and the outcome in a structured teaching example.', category: 'Everyday life', scope: 'research', reward: 12.5, slots: 2, deadline: new Date(now() + 86400_000).toISOString().slice(0,10), requirements: ['Clear context and outcome'] })
    await run(env.DB, "UPDATE tasks SET status='open',remaining_units=25000000 WHERE id=?", task.id)
    return task
  }
  return { env, payer, escrow, buyer, seller, contributor, user, sign, finalize, asset, fundedTask, status, wires, pins, beforeDelete: fn => { onDelete = fn }, setBalance: v => { available = v }, expire: () => { height = 1000 }, restore: () => { globalThis.fetch = originalFetch; env.DB.close() } }
}
async function withFixture(fn) { const f = await fixture(); try { await fn(f) } finally { f.restore() } }

test('integer token amounts reject precision loss, negative and non-finite inputs', () => {
  assert.equal(tokenUnits('12.50'), 12_500_000n)
  for (const value of ['NaN', '-1', '0', '1.001', '1e3', 'Infinity']) assert.throws(() => tokenUnits(value))
})
test('wallet authentication verifies a nonce and consumes it exactly once', () => withFixture(async f => {
  const request = new Request('https://experloom-v5.pages.dev/api/auth/challenge')
  const value = await challenge(request, f.env, { address: f.buyer.address })
  const signature = b64(new Uint8Array(await crypto.subtle.sign('Ed25519', f.buyer.keyPair.privateKey, new TextEncoder().encode(value.message))))
  const body = { address: f.buyer.address, id: value.id, signature }
  const login = await verifyLogin(request, f.env, body)
  assert.match(login.cookie, /HttpOnly; SameSite=Lax/)
  assert.match(login.cookie, /Secure/)
  await assert.rejects(() => verifyLogin(request, f.env, body), /expired|already/)
}))
test('forged login signatures and cross-origin requests are rejected', () => withFixture(async f => {
  const request = new Request('https://experloom-v5.pages.dev/api/auth/challenge')
  const value = await challenge(request, f.env, { address: f.buyer.address })
  await assert.rejects(() => verifyLogin(request, f.env, { address: f.buyer.address, id: value.id, signature: b64(randomBytes(64)) }), /signature/)
  const blocked = await handleRequest(new Request('https://experloom-v5.pages.dev/api/auth/challenge', { method: 'POST', headers: { Origin: 'https://evil.invalid', 'X-Experloom-Client': '1' }, body: '{}' }), f.env)
  assert.equal(blocked.status, 403)
}))
test('payment transaction cannot be altered or signed by a different wallet', () => withFixture(async f => {
  const prepared = await prepareTransfer(f.env, { sender: f.buyer.address, recipients: [{ address: f.seller.address, units: '1000000' }], memo: 'Experloom test' })
  const original = { wire: prepared.wire, message_hash: prepared.messageHash }
  const wire = await f.sign(prepared, f.buyer)
  await validateSignedWire(wire, original, f.buyer.address)
  const tx = getTransactionDecoder().decode(unb64(wire))
  const changed = { ...tx, messageBytes: Uint8Array.from(tx.messageBytes) }; changed.messageBytes[changed.messageBytes.length - 1] ^= 1
  await assert.rejects(() => validateSignedWire(b64(getTransactionEncoder().encode(changed)), original, f.buyer.address), /does not match/)
  await assert.rejects(() => validateSignedWire(prepared.wire, original, f.buyer.address), /signature/)
}))
test('purchase derives price from database and unlocks only after finality; replay pays once', () => withFixture(async f => {
  const assetId = await f.asset(), buyer = await f.user(f.buyer)
  const op = await prepareOperation(f.env, buyer, 'purchase', { accepted: true, items: [{ datasetId: assetId, license: 'research', price: 0.01 }], total: 0.01 }, id())
  assert.equal(op.amount, 2.5)
  const submitted = await broadcastOperation(f.env, buyer, op.id, await f.sign(op, f.buyer))
  assert.equal(submitted.status, 'submitted')
  assert.equal(await row(f.env.DB, 'SELECT COUNT(*) AS n FROM rights').then(r => r.n), 0)
  const completed = await f.finalize(op.id), repeated = await f.finalize(op.id)
  assert.equal(completed.receipt.id, repeated.receipt.id, 'A resumed finalized payment must still return its receipt')
  assert.equal(await row(f.env.DB, 'SELECT COUNT(*) AS n FROM rights').then(r => r.n), 1)
  assert.equal((await f.user(f.seller)).earned_units, '2500000')
  assert.equal((await row(f.env.DB, 'SELECT * FROM assets WHERE id=?', assetId)).owner, f.seller.address)
}))
test('exclusive acquisition changes the registry owner and blocks a second sale', () => withFixture(async f => {
  const assetId = await f.asset(), buyer = await f.user(f.buyer)
  const op = await prepareOperation(f.env, buyer, 'purchase', { accepted: true, items: [{ datasetId: assetId, license: 'ownership' }] }, id())
  await broadcastOperation(f.env, buyer, op.id, await f.sign(op, f.buyer)); await f.finalize(op.id)
  const asset = await row(f.env.DB, 'SELECT * FROM assets WHERE id=?', assetId)
  assert.equal(asset.owner, f.buyer.address); assert.equal(asset.paused, 1)
  await assert.rejects(() => prepareOperation(f.env, buyer, 'purchase', { accepted: true, items: [{ datasetId: assetId, license: 'ownership' }] }, id()), /unavailable|belongs/)
}))
test('concurrent ownership requests cannot reserve one asset twice', () => withFixture(async f => {
  const assetId = await f.asset(), body = { accepted: true, items: [{ datasetId: assetId, license: 'ownership' }] }
  await prepareOperation(f.env, await f.user(f.buyer), 'purchase', body, id())
  const other = await f.user(f.contributor)
  await assert.rejects(() => prepareOperation(f.env, other, 'purchase', body, id()), /Another purchase/)
}))
test('expired unbroadcast operations release locks without creating rights', () => withFixture(async f => {
  const assetId = await f.asset()
  const op = await prepareOperation(f.env, await f.user(f.buyer), 'purchase', { accepted: true, items: [{ datasetId: assetId, license: 'ownership' }] }, id())
  f.expire(); const result = await reconcile(f.env, await row(f.env.DB, 'SELECT * FROM operations WHERE id=?', op.id))
  assert.equal(result.status, 'failed')
  assert.equal((await row(f.env.DB, 'SELECT COUNT(*) AS n FROM asset_locks')).n, 0)
  assert.equal((await row(f.env.DB, 'SELECT COUNT(*) AS n FROM rights')).n, 0)
}))
test('insufficient funds are rejected before reserving assets', () => withFixture(async f => {
  const assetId = await f.asset(), buyer = await f.user(f.buyer); f.setBalance('0')
  await assert.rejects(() => prepareOperation(f.env, buyer, 'purchase', { accepted: true, items: [{ datasetId: assetId, license: 'ownership' }] }, id()), /insufficient/)
  assert.equal((await row(f.env.DB, 'SELECT COUNT(*) AS n FROM asset_locks')).n, 0)
}))
test('task submission, revision and verified payout enforce separate accounts', () => withFixture(async f => {
  const task = await f.fundedTask(), company = await f.user(f.buyer), contributor = await f.user(f.contributor)
  await assert.rejects(() => applyToTask(f.env, company, task.id, { action: 'join', accepted: true }), /different contributor/)
  await applyToTask(f.env, contributor, task.id, { action: 'join', accepted: true })
  let app = await applyToTask(f.env, contributor, task.id, { action: 'submit', accepted: true, note: 'A fictional participant tried an everyday task and explained the result clearly.', files: [] })
  await assert.rejects(() => reviewApplication(f.env, contributor, app.id, { decision: 'reject', feedback: 'Not allowed to review.' }), /cannot review/)
  await reviewApplication(f.env, company, app.id, { decision: 'revise', feedback: 'Please describe the outcome more specifically.' })
  app = await applyToTask(f.env, contributor, task.id, { action: 'submit', accepted: true, note: 'The updated fictional experience includes a measured outcome and an explanation.', files: [] })
  const op = await prepareOperation(f.env, company, 'payout', { applicationId: app.id, checked: true }, id())
  assert.equal(op.serverSigned, true)
  await broadcastOperation(f.env, company, op.id); await f.finalize(op.id); await f.finalize(op.id)
  const paid = await row(f.env.DB, 'SELECT * FROM applications WHERE id=?', app.id)
  const funded = await row(f.env.DB, 'SELECT * FROM tasks WHERE id=?', task.id)
  assert.equal(paid.status, 'Paid'); assert.equal(funded.remaining_units, 12500000); assert.equal(funded.accepted, 1)
  assert.equal((await f.user(f.contributor)).earned_units, '12500000')
  await assert.rejects(() => prepareOperation(f.env, company, 'payout', { applicationId: app.id, checked: true }, id()), /not awaiting/)
}))
test('pending review prevents refund and a completed refund releases only unspent funds', () => withFixture(async f => {
  const task = await f.fundedTask(), company = await f.user(f.buyer), contributor = await f.user(f.contributor)
  await applyToTask(f.env, contributor, task.id, { action: 'join', accepted: true })
  const app = await applyToTask(f.env, contributor, task.id, { action: 'submit', accepted: true, note: 'A clearly fictional teaching experience with sufficient context and a documented outcome.', files: [] })
  await assert.rejects(() => prepareOperation(f.env, company, 'refund-task', { taskId: task.id }, id()), /pending reviews/)
  await reviewApplication(f.env, company, app.id, { decision: 'reject', feedback: 'The teaching example does not meet this task criterion.' })
  const op = await prepareOperation(f.env, company, 'refund-task', { taskId: task.id }, id())
  await broadcastOperation(f.env, company, op.id); await f.finalize(op.id); await f.finalize(op.id)
  const closed = await row(f.env.DB, 'SELECT * FROM tasks WHERE id=?', task.id)
  assert.equal(closed.status, 'closed'); assert.equal(closed.refunded_units, 25000000); assert.equal(closed.remaining_units, 0)
}))
test('faucet retries share one on-chain operation and arbitrary recipients are ignored', () => withFixture(async f => {
  const user = await f.user(f.buyer)
  const first = await prepareOperation(f.env, user, 'faucet', { amount: 999999, to: f.seller.address }, id())
  const retry = await prepareOperation(f.env, user, 'faucet', {}, id())
  assert.equal(first.id, retry.id); assert.equal(first.amount, 1000)
  const payload = JSON.parse((await row(f.env.DB, 'SELECT payload FROM operations WHERE id=?', first.id)).payload)
  assert.equal(payload.recipients[0].address, user.address)
  await broadcastOperation(f.env, user, first.id); await f.finalize(first.id)
}))
test('private file access checks owner, purchased license, task reviewer and revoked ownership', () => withFixture(async f => {
  const assetId = await f.asset(), buyer = await f.user(f.buyer), seller = await f.user(f.seller)
  const file = { owner: seller.address, asset_id: assetId }
  assert.equal(await fileAccess(f.env, buyer, file), false); assert.equal(await fileAccess(f.env, seller, file), true)
  await run(f.env.DB, 'UPDATE assets SET owner=? WHERE id=?', buyer.address, assetId)
  assert.equal(await fileAccess(f.env, buyer, file), true); assert.equal(await fileAccess(f.env, seller, file), false)
}))
test('protected endpoints reject anonymous access and never expose signing secrets', () => withFixture(async f => {
  const response = await handleRequest(new Request('https://experloom-v5.pages.dev/api/files/nonexistent'), f.env)
  assert.equal(response.status, 401)
  const state = await snapshot(f.env, null), json = JSON.stringify(state)
  for (const name of ['SOLANA_PAYER_SEED','FILE_ENCRYPTION_KEY','ADMIN_TOKEN','wrapped_key']) assert.ok(!json.includes(name))
  assert.equal(state.state.wallet.connected, false)
}))

test('encrypted IPFS round trip preserves bytes, hides plaintext, and enforces the purchased license', () => withFixture(async f => {
  const seller = await f.user(f.seller), buyer = await f.user(f.buyer)
  const original = new TextEncoder().encode('Original fictional experience: the action, outcome and perspective are different signals.')
  const upload = await storeEncryptedFile(f.env, seller, original, 'experience.txt', 'text/plain')
  assert.notDeepEqual(f.pins.get(upload.cid), original)
  assert.equal(f.pins.get(upload.cid).length, original.length + 16)
  const asset = await createAsset(f.env, seller, { title: 'A synthetic learning experience', description: 'An original synthetic test experience with a real encrypted downloadable source file.', context: 'A fictional user encounters an unfamiliar situation.', action: 'They try an alternative and explain why they changed course.', outcome: 'The fictional task is completed successfully.', reflection: 'The correction is more useful than the final result alone.', price: 5, category: 'Everyday life', allowedLicenses: ['research','ownership'], files: [upload], rightsConfirmed: true, consentConfirmed: true, usageRestrictions: ['Synthetic data only.'] })
  assert.equal(asset.files.length, 2)
  assert.ok(asset.usageRestrictions.includes('Synthetic data only.'))
  await assert.rejects(() => downloadFile(f.env, buyer, upload.id), /not available/)
  const op = await prepareOperation(f.env, buyer, 'purchase', { accepted: true, items: [{ datasetId: asset.id, license: 'research' }] }, id())
  await broadcastOperation(f.env, buyer, op.id, await f.sign(op, f.buyer))
  await assert.rejects(() => downloadFile(f.env, buyer, upload.id), /not available/)
  await f.finalize(op.id)
  const received = new Uint8Array(await (await downloadFile(f.env, buyer, upload.id)).arrayBuffer())
  assert.deepEqual(received, original)
  const sellerState = await snapshot(f.env, seller)
  assert.equal(sellerState.state.transactions[0].amount, 5, 'Seller sees the actual incoming payment')
  assert.equal((await deleteDraft(f.env, seller, upload.id)).deleted, false, 'Published sources cannot be removed as drafts')
}))

test('draft pin deletion blocks concurrent publication and removes only a draft', () => withFixture(async f => {
  const seller = await f.user(f.seller)
  const file = await storeEncryptedFile(f.env, seller, new TextEncoder().encode('Temporary original source'), 'draft.txt', 'text/plain')
  f.beforeDelete(async () => {
    await assert.rejects(() => validateFiles(f.env, seller, [file]), /unavailable/)
    await assert.rejects(() => downloadFile(f.env, seller, file.id), /not available/)
  })
  assert.equal((await deleteDraft(f.env, seller, file.id)).deleted, true)
  assert.equal(f.pins.has(file.cid), false)
  assert.equal(await row(f.env.DB, 'SELECT id FROM files WHERE id=?', file.id), null)
}))

test('task text submissions produce encrypted source packages and revisions receive new CIDs', () => withFixture(async f => {
  const task = await f.fundedTask(), contributor = await f.user(f.contributor), company = await f.user(f.buyer)
  await applyToTask(f.env, contributor, task.id, { action: 'join', accepted: true })
  const first = await applyToTask(f.env, contributor, task.id, { action: 'submit', accepted: true, note: 'A fictional experience documents a choice, a correction and an observed outcome.', files: [] })
  assert.equal(first.files[0].purpose, 'submission-manifest')
  const text = await (await downloadFile(f.env, company, first.files[0].id)).text()
  assert.equal(JSON.parse(text).applicationId, first.id)
  await reviewApplication(f.env, company, first.id, { decision: 'revise', feedback: 'Please include a clearer account of the outcome.' })
  const second = await applyToTask(f.env, contributor, task.id, { action: 'submit', accepted: true, note: 'The revised fictional experience explains that the task completed after a safer change of approach.', files: first.files })
  assert.equal(second.files.length, 1)
  assert.notEqual(first.files[0].cid, second.files[0].cid)
  await assert.rejects(async () => downloadFile(f.env, await f.user(f.seller), second.files[0].id), /not available/)
}))

test('a nonfinal chain error cannot release an exclusive purchase lock', () => withFixture(async f => {
  const assetId = await f.asset(), buyer = await f.user(f.buyer)
  const op = await prepareOperation(f.env, buyer, 'purchase', { accepted: true, items: [{ datasetId: assetId, license: 'ownership' }] }, id())
  f.status.set(op.signature, { confirmationStatus: 'confirmed', err: { InstructionError: [1, 'Custom'] } })
  assert.equal((await reconcile(f.env, await row(f.env.DB, 'SELECT * FROM operations WHERE id=?', op.id))).status, 'prepared')
  assert.ok(await row(f.env.DB, 'SELECT * FROM asset_locks WHERE asset_id=?', assetId))
  f.status.set(op.signature, { confirmationStatus: 'finalized', err: { InstructionError: [1, 'Custom'] } })
  assert.equal((await reconcile(f.env, await row(f.env.DB, 'SELECT * FROM operations WHERE id=?', op.id))).status, 'failed')
}))

test('notifications are private, retain their read state, and resubmissions become new unread updates', () => withFixture(async f => {
  const task = await f.fundedTask(), contributor = await f.user(f.contributor), company = await f.user(f.buyer)
  await applyToTask(f.env, contributor, task.id, { action: 'join', accepted: true })
  const app = await applyToTask(f.env, contributor, task.id, { action: 'submit', accepted: true, note: 'A fictional contributor explains a correction and the observed outcome in an original test scenario.', files: [] })
  const first = (await snapshot(f.env, company)).state.notifications
  assert.equal(first.length, 1)
  assert.equal(first[0].title, 'New contribution to review')
  assert.equal(first[0].read, false)
  assert.equal((await snapshot(f.env, await f.user(f.seller))).state.notifications.length, 0)
  assert.equal((await snapshot(f.env, null)).state.notifications.length, 0)
  const request = new Request('https://experloom-v5.pages.dev/api/auth/challenge')
  const nonce = await challenge(request, f.env, { address: company.address })
  const signature = b64(new Uint8Array(await crypto.subtle.sign('Ed25519', f.buyer.keyPair.privateKey, new TextEncoder().encode(nonce.message))))
  const login = await verifyLogin(request, f.env, { address: company.address, id: nonce.id, signature })
  const read = await handleRequest(new Request('https://experloom-v5.pages.dev/api/notifications/read', {
    method: 'POST', headers: { 'Origin':'https://experloom-v5.pages.dev','X-Experloom-Client':'1','Content-Type':'application/json','Cookie':login.cookie.split(';')[0] }, body: '{}',
  }), f.env)
  assert.equal(read.status, 200)
  const refreshed = await f.user(f.buyer)
  assert.equal((await snapshot(f.env, refreshed)).state.notifications[0].read, true)
  await reviewApplication(f.env, refreshed, app.id, { decision: 'revise', feedback: 'Please make the outcome more specific.' })
  assert.equal((await snapshot(f.env, contributor)).state.notifications[0].title, 'Changes requested for your contribution')
  await applyToTask(f.env, contributor, task.id, { action: 'submit', accepted: true, note: 'The corrected synthetic experience now names the final outcome and explains the reason for a different choice.', files: [] })
  const newTime = JSON.parse(refreshed.profile).notificationsReadAt + 5000
  await run(f.env.DB, 'UPDATE applications SET submitted_at=? WHERE id=?', newTime, app.id)
  const second = (await snapshot(f.env, refreshed)).state.notifications[0]
  assert.equal(second.date, newTime)
  assert.equal(second.read, false)
  assert.notEqual(second.id, first[0].id)
}))
