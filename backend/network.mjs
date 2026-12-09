// Which Solana cluster this deployment serves. One process = one network.
// Mainnet must be enabled explicitly: SOLANA_NETWORK=mainnet AND MAINNET_ENABLED=true.
export const GENESIS = { devnet: 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG', mainnet: '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d' }
let current = 'devnet'
export function networkOf(env) {
  if (env?.SOLANA_NETWORK === 'mainnet') {
    if (env.MAINNET_ENABLED !== 'true') throw new Error('Mainnet is not enabled for this deployment.')
    return 'mainnet'
  }
  if (env?.SOLANA_NETWORK && env.SOLANA_NETWORK !== 'devnet') throw new Error('Unsupported Solana network.')
  return 'devnet'
}
export const useNetwork = (env) => (current = networkOf(env))
export const isMainnet = (env) => (env ? networkOf(env) : current) === 'mainnet'
export const chainId = (env) => 'solana:' + (env ? networkOf(env) : current)
export const networkLabel = (env) => (isMainnet(env) ? 'Solana' : 'Solana devnet')
export const explorer = (type, id) => `https://explorer.solana.com/${type}/${id}${current === 'mainnet' ? '' : '?cluster=devnet'}`
// Beta safety caps on mainnet (display units). Devnet keeps its existing limits.
export const MAINNET_CAPS = { experiencePriceSOL: 20, taskBudget: { USDC: 2000, USDT: 2000, SOL: 10 } }
