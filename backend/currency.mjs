// Payment currencies.
//  - Company tasks: the company picks USDC, USDT or SOL.
//  - Experience sales: SOL only.
//  - LIVD: legacy devnet token, shown as "coming soon" in the on-chain build.
// Network fees are always sponsored by the server wallet, so users never need SOL for fees.
import { rpc } from './chain.mjs'

export const NATIVE_SOL = '11111111111111111111111111111111' // program's NATIVE_SOL marker (system program id)
export const CURRENCIES = {
  USDC: { symbol: 'USDC', name: 'USD Coin', decimals: 6, step: 2 },
  USDT: { symbol: 'USDT', name: 'Tether USD', decimals: 6, step: 2 },
  SOL: { symbol: 'SOL', name: 'Solana', decimals: 9, step: 4, native: true },
  LIVD: { symbol: 'LIVD', name: 'Lived', decimals: 6, step: 2, comingSoon: true },
}
export const TASK_CURRENCIES = ['USDC', 'USDT', 'SOL']
export const EXPERIENCE_CURRENCY = 'SOL'
// Smallest SOL amounts keep every payout above the rent-exempt minimum of a brand-new wallet (~0.00089 SOL).
export const MIN_UNITS = { SOL: { reward: 1_000_000n, price: 10_000_000n } } // 0.001 SOL reward, 0.01 SOL base price
export const MAX_DISPLAY = { USDC: 100000, USDT: 100000, SOL: 1000, LIVD: 10000 }

const httpError = (status, message) => Object.assign(new Error(message), { status })
export const currencyInfo = (code) => {
  const info = CURRENCIES[code]
  if (!info) throw httpError(400, 'Unsupported currency.')
  return info
}
/** Parse a user-entered decimal amount into integer base units of `code`. */
export function unitsOf(value, code) {
  const { decimals, step } = currencyInfo(code)
  const text = String(value).trim()
  if (!new RegExp(`^\\d{1,9}(\\.\\d{1,${step}})?$`).test(text)) throw httpError(400, `Use a positive ${code} amount with at most ${step} decimals.`)
  const [whole, fraction = ''] = text.split('.')
  const units = BigInt(whole) * 10n ** BigInt(decimals) + BigInt(fraction.padEnd(decimals, '0'))
  if (units <= 0n) throw httpError(400, `The ${code} amount must be positive.`)
  if (units > BigInt(MAX_DISPLAY[code]) * 10n ** BigInt(decimals)) throw httpError(400, `Choose an amount up to ${MAX_DISPLAY[code].toLocaleString('en-US')} ${code}.`)
  return units
}
export const displayOf = (units, code = 'LIVD') => Number(BigInt(units || 0)) / 10 ** currencyInfo(code).decimals
export const currencyOfData = (data) => (data && CURRENCIES[data.currency] ? data.currency : 'LIVD')

export function mintOf(env, code) {
  if (code === 'SOL') return NATIVE_SOL
  const mint = { USDC: env.USDC_MINT, USDT: env.USDT_MINT, LIVD: env.LIVD_MINT }[code]
  if (!mint) throw httpError(503, `${code} payments are not configured yet.`)
  return mint
}
export const configuredCurrencies = (env) => TASK_CURRENCIES.filter((c) => c === 'SOL' || (c === 'USDC' ? env.USDC_MINT : env.USDT_MINT))

/** Balance of `owner` in base units of `code`. */
export async function balanceOf(env, owner, code) {
  if (code === 'SOL') return BigInt((await rpc(env, 'getBalance', [owner, { commitment: 'confirmed' }])).value)
  const result = await rpc(env, 'getTokenAccountsByOwner', [owner, { mint: mintOf(env, code) }, { encoding: 'jsonParsed', commitment: 'confirmed' }])
  return result.value.reduce((sum, item) => sum + BigInt(item.account.data.parsed.info.tokenAmount.amount), 0n)
}
