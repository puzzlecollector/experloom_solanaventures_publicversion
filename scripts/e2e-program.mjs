// End-to-end check of the backend operations in on-chain mode against the real Experloom program.
//   Local:  REPO=$PWD node scripts/e2e-program.mjs          (solana-test-validator on :8899 with the program + Memo4c2 loaded)
//   Devnet: REPO=$PWD NETWORK=devnet node scripts/e2e-program.mjs
// Company tasks are exercised in USDC, USDT and SOL; experience sales in SOL. Pinata is stubbed; Solana is real.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { CID } from 'multiformats/cid'
import { sha256 } from 'multiformats/hashes/sha2'
import { getTransactionDecoder, getTransactionEncoder, partiallySignTransaction } from '@solana/kit'
const R = process.env.REPO || process.cwd()
const { testDatabase } = await import(R + '/tests/support/d1.mjs')
const { signerFromSeed, b64, unb64 } = await import(R + '/backend/chain.mjs')
const { prepareOperation, broadcastOperation, reconcile } = await import(R + '/backend/operations.mjs')
const { row, run, id, now, safeJSON } = await import(R + '/backend/security.mjs')
const { createTask, applyToTask } = await import(R + '/backend/catalog.mjs')
const { balanceOf, displayOf } = await import(R + '/backend/currency.mjs')
const P = await import(R + '/backend/program.mjs')

const DEVNET = process.env.NETWORK === 'devnet'
const PROGRAM = 'Ga5PYNfgJVZHaTpanoNoTTaThsecwhGhpHhisfJkuk6m'
let env
if (DEVNET) {
  const sec = JSON.parse(readFileSync(R + '/.local/devnet/secrets.json', 'utf8')), pub = JSON.parse(readFileSync(R + '/.local/devnet/public.json', 'utf8'))
  env = { SOLANA_RPC_URL: process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com', SOLANA_PAYER_SEED: sec.payer, LIVD_MINT: pub.mint, USDC_MINT: pub.usdcMint, USDT_MINT: pub.usdtMint }
} else {
  // Local: the CLI wallet is the program admin, fee payer, treasury and faucet source.
  const URL_ = 'http://127.0.0.1:8899'
  const seed = b64(Uint8Array.from(JSON.parse(readFileSync(process.env.HOME + '/.config/solana/id.json'))).subarray(0, 32))
  const sh = (c) => execSync(c, { stdio: 'pipe' }).toString()
  const mint = () => {
    const m = sh(`spl-token create-token --decimals 6 --url ${URL_}`).match(/Address:\s+(\w+)/)[1]
    sh(`spl-token create-account ${m} --url ${URL_}`); sh(`spl-token mint ${m} 1000000 --url ${URL_}`)
    return m
  }
  env = { SOLANA_RPC_URL: URL_, SOLANA_PAYER_SEED: seed, LIVD_MINT: mint(), USDC_MINT: mint(), USDT_MINT: mint() }
}
const MAINNET_MODE = process.env.MAINNET_MODE === '1' // local validator, but the backend runs exactly as on mainnet (no faucet, caps)
Object.assign(env, { DB: testDatabase(), SOLANA_NETWORK: MAINNET_MODE ? 'mainnet' : 'devnet', MAINNET_ENABLED: MAINNET_MODE ? 'true' : undefined, EXPERLOOM_PROGRAM_ID: PROGRAM, DEPLOYMENT_READY: 'true', PINATA_JWT: 'stub', FILE_ENCRYPTION_KEY: b64(randomBytes(32)) })

// Stub Pinata only.
const realFetch = globalThis.fetch, pins = new Map()
globalThis.fetch = async (url, options) => {
  const u = String(url)
  if (u === 'https://uploads.pinata.cloud/v3/files') { const bytes = new Uint8Array(await options.body.get('file').arrayBuffer()); const cid = CID.createV1(0x55, await sha256.digest(bytes)).toString(); pins.set(cid, bytes); return Response.json({ data: { cid, id: 'pin-' + cid } }) }
  if (u.startsWith('https://gateway.pinata.cloud/ipfs/')) { const b = pins.get(u.split('/').at(-1)); return b ? new Response(b) : new Response(null, { status: 404 }) }
  if (u.startsWith('https://api.pinata.cloud/')) return new Response(null, { status: 204 })
  return realFetch(url, options)
}

const cfg = await P.programConfig(env)
env.TREASURY_ADDRESS = cfg.treasury
assert.equal(cfg.admin, (await signerFromSeed(env.SOLANA_PAYER_SEED)).address, 'the server payer must be the program admin')
const wallet = async () => signerFromSeed(b64(randomBytes(32)))
const [company, contributor, creator, buyer] = await Promise.all([wallet(), wallet(), wallet(), wallet()])
for (const [i, s] of [company, contributor, creator, buyer].entries()) await run(env.DB, 'INSERT INTO users(address,profile,created_at) VALUES(?,?,?)', s.address, JSON.stringify({ name: 'U' + i }), now())
const user = (s) => row(env.DB, 'SELECT * FROM users WHERE address=?', s.address)
const bal = async (owner, c) => displayOf(await balanceOf(env, owner, c).catch(() => 0n), c)
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} != ${b}`)
const sign = async (op, s) => b64(getTransactionEncoder().encode(await partiallySignTransaction([s.keyPair], getTransactionDecoder().decode(unb64(op.wire)))))
async function execute(actor, kind, body) {
  const u = await user(actor)
  const op = await prepareOperation(env, u, kind, body, id())
  await broadcastOperation(env, u, op.id, op.serverSigned ? undefined : await sign(op, actor))
  for (let i = 0; i < 120; i++) {
    const r = await reconcile(env, await row(env.DB, 'SELECT * FROM operations WHERE id=?', op.id))
    if (r.status === 'confirmed') return r
    if (r.status === 'failed') throw new Error(kind + ' failed: ' + JSON.stringify(r))
    await new Promise((x) => setTimeout(x, 1000))
  }
  throw new Error(kind + ' not finalized')
}
const log = (...a) => console.log('✔', ...a)

// ---- Test funds (server-signed faucet): 1000 USDC + 1000 USDT + 0.2 SOL each
if (MAINNET_MODE) {
  await assert.rejects(execute(company, 'faucet', {}), /devnet demo/, 'faucet must be disabled on mainnet')
  log('mainnet mode: faucet refused')
  // Fund like a real user would: transfers from the local CLI wallet.
  const sh = (c) => execSync(c, { stdio: 'pipe' }).toString()
  for (const who of [company, buyer]) {
    for (const m of [env.USDC_MINT, env.USDT_MINT]) sh(`spl-token transfer ${m} 1000 ${who.address} --fund-recipient --allow-unfunded-recipient --url ${env.SOLANA_RPC_URL}`)
    sh(`solana transfer ${who.address} 0.2 --allow-unfunded-recipient --url ${env.SOLANA_RPC_URL}`)
  }
  // Beta caps
  await assert.rejects(createTask(env, await user(company), { currency: 'USDC', title: 'Too big a budget for beta', team: 'Lab', description: 'Budget over the mainnet beta cap should be refused here.', category: 'Robotics', scope: 'research', reward: 1000, slots: 3, deadline: new Date(now() + 86400_000).toISOString().slice(0, 10), requirements: [] }), /mainnet beta/)
  log('mainnet mode: task budget cap enforced')
} else for (const who of [company, buyer]) await execute(who, 'faucet', {})
close(await bal(company.address, 'USDC'), 1000, 'faucet USDC'); close(await bal(company.address, 'USDT'), 1000, 'faucet USDT'); close(await bal(company.address, 'SOL'), 0.2, 'faucet SOL')
log('faucet: company + buyer each got 1000 USDC, 1000 USDT, 0.2 SOL (fees paid by server)')

// ---- Company task track in each currency
for (const [currency, reward] of [['USDC', 20], ['USDT', 15], ['SOL', 0.01]]) {
  const price = Math.ceil(reward * 1.2 * 1e4) / 1e4
  const c0 = await bal(company.address, currency), k0 = await bal(contributor.address, currency)
  const task = await createTask(env, await user(company), { currency, title: `Egocentric task paid in ${currency}`, team: 'Robot lab', description: 'Record a first-person video of you loading a dishwasher, hands visible, continuous take.', category: 'Robotics', scope: 'research', reward, slots: 3, deadline: new Date(now() + 86400_000).toISOString().slice(0, 10), requirements: ['Hands visible'] })
  assert.equal(task.currency, currency)
  await execute(company, 'fund-task', { taskId: task.id })
  const t = await row(env.DB, 'SELECT * FROM tasks WHERE id=?', task.id)
  close(c0 - await bal(company.address, currency), price * 3, `${currency} budget locked`)
  await applyToTask(env, await user(contributor), task.id, { action: 'join', accepted: true })
  const app = await applyToTask(env, await user(contributor), task.id, { action: 'submit', accepted: true, note: `First-person dishwasher loading paid in ${currency}, hands visible throughout.`, files: [] })
  await execute(company, 'payout', { applicationId: app.id, checked: true })
  close(await bal(contributor.address, currency) - k0, reward, `${currency} contributor paid`)
  await execute(company, 'refund-task', { taskId: task.id })
  close(c0 - await bal(company.address, currency), price, `${currency} net company spend`)
  assert.equal((await row(env.DB, 'SELECT status FROM tasks WHERE id=?', task.id)).status, 'closed')
  log(`${currency} task: locked 3×${price} in vault ${t.chain_request.slice(0, 8)}…, contributor +${reward}, unused ${+(price * 2).toFixed(6)} refunded`)
}
const earned = safeJSON((await user(contributor)).earnings)
close(displayOf(BigInt(earned.USDC), 'USDC'), 20, 'earnings USDC'); close(displayOf(BigInt(earned.SOL), 'SOL'), 0.01, 'earnings SOL')
log('contributor earnings tracked per currency:', JSON.stringify(Object.fromEntries(Object.entries(earned).map(([c, v]) => [c, displayOf(BigInt(v), c)]))))

// ---- Experience track in SOL (creator wallet starts at 0 SOL)
const assetId = id('exp-')
const data = { title: 'Egocentric: folding laundry', contributor: 'Creator', image: '/media/city.webp', category: 'Robotics', allowedLicenses: ['ownership', 'research', 'commercial', 'evaluation'], files: [], sample: {}, royaltyBps: 500, currency: 'SOL' }
await run(env.DB, 'INSERT INTO assets(id,creator,owner,data,price_units,content_cid,created_at) VALUES(?,?,?,?,?,?,?)', assetId, creator.address, creator.address, JSON.stringify(data), '20000000', 'bafkrei-e2e', now())
const lic = await execute(buyer, 'purchase', { accepted: true, items: [{ datasetId: assetId, license: 'commercial' }] })
const a = await row(env.DB, 'SELECT * FROM assets WHERE id=?', assetId)
const ex = await P.readExperience(env, a.chain_address)
assert.equal(ex.mint, P.SYSTEM_PROGRAM, 'experience is priced in native SOL')
const lp = displayOf(ex.licensePrices[1], 'SOL')
close(await bal(creator.address, 'SOL'), lp * 0.9, 'creator got 90% in SOL')
assert.ok(await P.accountExists(env, await P.licensePda(env, a.chain_address, buyer.address, 1)))
assert.equal(lic.currency, 'SOL')
log(`SOL license: buyer paid ${lp} SOL → creator ${+(lp * 0.9).toFixed(9)} SOL (plain SOL), fee ${+(lp * 0.1).toFixed(9)}; License PDA on-chain`)
const sp = displayOf(ex.salePrice, 'SOL')
await execute(buyer, 'purchase', { accepted: true, items: [{ datasetId: assetId, license: 'ownership' }] })
close(await bal(creator.address, 'SOL'), (lp + sp) * 0.9, 'creator got ownership proceeds')
assert.equal((await P.readExperience(env, a.chain_address)).owner, buyer.address)
log(`SOL ownership: ${sp} SOL, on-chain owner = buyer, creator keeps attribution + consent`)
console.log(`ALL ${DEVNET ? 'DEVNET' : MAINNET_MODE ? 'LOCAL MAINNET-MODE' : 'LOCAL'} E2E PASSED`, DEVNET ? `https://explorer.solana.com/address/${a.chain_address}?cluster=devnet` : '')
