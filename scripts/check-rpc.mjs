import { readFile } from 'node:fs/promises'
import { rpc, DEVNET_GENESIS } from '../backend/chain.mjs'
const config = await readFile(new URL('../.env.solana.local', import.meta.url), 'utf8')
const url = config.match(/^SOLANA_RPC_URL=(.+)$/m)?.[1].trim()
if (!url) throw new Error('Save a devnet RPC URL in .env.solana.local first.')
const env = { SOLANA_NETWORK: 'devnet', SOLANA_RPC_URL: url }
const genesis = await rpc(env, 'getGenesisHash')
if (genesis !== DEVNET_GENESIS) throw new Error('Refusing this endpoint: it is not Solana devnet.')
console.log(JSON.stringify({ provider: new URL(url).hostname, verifiedNetwork: 'solana:devnet', genesis, health: await rpc(env, 'getHealth') }))
