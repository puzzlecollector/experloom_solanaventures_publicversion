import { readFile, writeFile } from 'node:fs/promises'
const secret = JSON.parse(await readFile(new URL('../.local/devnet/secrets.json', import.meta.url), 'utf8'))
const pub = JSON.parse(await readFile(new URL('../.local/devnet/public.json', import.meta.url), 'utf8'))
const env = {
  SOLANA_NETWORK: 'devnet', SOLANA_RPC_URL: pub.rpc, LIVD_MINT: pub.mint,
  DEPLOYMENT_READY: pub.deployed ? 'true' : 'false',
  TREASURY_ADDRESS: pub.payer, ESCROW_ADDRESS: pub.escrow,
  SOLANA_PAYER_SEED: secret.payer, SOLANA_ESCROW_SEED: secret.escrow,
  FILE_ENCRYPTION_KEY: secret.encryptionKey, ADMIN_TOKEN: secret.adminToken,
  // Experloom on-chain program (escrow vaults, rights registry, royalties, consent).
  EXPERLOOM_PROGRAM_ID: pub.program || 'Ga5PYNfgJVZHaTpanoNoTTaThsecwhGhpHhisfJkuk6m',
  // Test stablecoins on devnet (mainnet: USDC EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v, USDT Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB).
  ...(pub.usdcMint ? { USDC_MINT: pub.usdcMint } : {}), ...(pub.usdtMint ? { USDT_MINT: pub.usdtMint } : {}),
}
try {
  const ipfs = await readFile(new URL('../.env.ipfs.local', import.meta.url), 'utf8')
  for (const key of ['PINATA_JWT', 'IPFS_GATEWAY']) {
    const value = ipfs.match(new RegExp('^\\s*' + key + '\\s*=\\s*(.+?)\\s*$', 'm'))?.[1]?.replace(/^['"]|['"]$/g, '')
    if (value) env[key] = value
  }
} catch (error) { if (error.code !== 'ENOENT') throw error }
try {
  const customRPC = await readFile(new URL('../.env.solana.local', import.meta.url), 'utf8')
  const value = customRPC.match(/^\s*SOLANA_RPC_URL\s*=\s*(.+?)\s*$/m)?.[1]?.replace(/^['"]|['"]$/g, '')
  if (value) {
    const parsed = new URL(value)
    if (parsed.protocol !== 'https:') throw new Error('Use an HTTPS devnet RPC endpoint.')
    env.SOLANA_RPC_URL = value
  }
} catch (error) { if (error.code !== 'ENOENT') throw error }
await writeFile(new URL('../.dev.vars', import.meta.url), Object.entries(env).map(([k,v]) => `${k}=${v}`).join('\n') + '\n', { mode: 0o600 })
// Plain network settings live in wrangler.jsonc. A duplicate secret binding
// prevents Pages from publishing the function.
const cloudflareSecrets = Object.fromEntries(Object.entries(env).filter(([key]) => key !== 'SOLANA_NETWORK'))
await writeFile(new URL('../.local/devnet/cloudflare-secrets.json', import.meta.url), JSON.stringify(cloudflareSecrets), { mode: 0o600 })
console.log(JSON.stringify({ configured: Object.keys(env), ipfsReady: !!env.PINATA_JWT, network: 'devnet', secretsPrinted: false }))
