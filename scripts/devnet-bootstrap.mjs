import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { generateKeyPairSync, randomBytes } from 'node:crypto'
import { signerFromSeed, rpc, b64, DEVNET_RPC } from '../backend/chain.mjs'

const directory = new URL('../.local/devnet/', import.meta.url)
await mkdir(directory, { recursive: true })
const path = new URL('secrets.json', directory)
let secret
try { secret = JSON.parse(await readFile(path, 'utf8')) } catch (error) {
  if (error.code !== 'ENOENT') throw error
  const seed = () => b64(new Uint8Array(generateKeyPairSync('ed25519').privateKey.export({ type: 'pkcs8', format: 'der' }).subarray(-32)))
  secret = { network: 'devnet', payer: seed(), escrow: seed(), mint: seed(), creators: [seed(), seed(), seed()], company: seed(), encryptionKey: b64(randomBytes(32)), adminToken: randomBytes(32).toString('hex') }
  await writeFile(path, JSON.stringify(secret, null, 2), { flag: 'wx', mode: 0o600 })
}
if (secret.network !== 'devnet') throw new Error('Devnet only.')
let priorPublic = {}
try { priorPublic = JSON.parse(await readFile(new URL('public.json', directory), 'utf8')) } catch (error) { if (error.code !== 'ENOENT') throw error }
const publicConfig = { ...priorPublic, network: 'devnet', symbol: 'LIVD', name: 'Lived', standard: 'SPL Token', decimals: 6, rpc: DEVNET_RPC }
for (const name of ['payer', 'escrow', 'mint', 'company']) publicConfig[name] = (await signerFromSeed(secret[name])).address
publicConfig.creators = await Promise.all(secret.creators.map(async (seed) => (await signerFromSeed(seed)).address))
await writeFile(new URL('public.json', directory), JSON.stringify(publicConfig, null, 2))
if (process.argv.includes('--airdrop')) {
  const before = await rpc({}, 'getBalance', [publicConfig.payer, { commitment: 'confirmed' }])
  console.log('Devnet fee payer:', publicConfig.payer, 'Balance:', before.value / 1e9, 'test SOL')
  if (before.value < 100_000_000) {
    try {
      const signature = await rpc({}, 'requestAirdrop', [publicConfig.payer, 2_000_000_000])
      console.log('Airdrop requested:', signature)
    } catch (error) { console.log('Airdrop unavailable:', error.message); process.exitCode = 2 }
  }
} else console.log(JSON.stringify(publicConfig, null, 2))
