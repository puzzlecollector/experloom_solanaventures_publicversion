// Inside the Experloom Android app (Capacitor shell for the Solana dApp Store) there is no injected wallet and a
// WebView cannot host Mobile Wallet Adapter's local WebSocket. The shell ships a native MWA plugin ("Mwa");
// this file exposes it as a Wallet Standard wallet so the normal sign-in and payment code works unchanged.
import { getBase58Decoder } from '@solana/kit'
import { MAINNET, CHAIN } from '../network.js'

const plugin = () => window.Capacitor?.isNativePlatform?.() && window.Capacitor?.Plugins?.Mwa
export const inNativeApp = () => !!plugin()
const b64 = (bytes) => btoa(Array.from(bytes, (v) => String.fromCharCode(v)).join(''))
const unb64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))
const FEATURES = ['solana:signMessage', 'solana:signTransaction']
const ICON =
  'data:image/svg+xml;base64,' +
  btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0b0e0c"/><rect x="14" y="20" width="36" height="26" rx="5" fill="none" stroke="#c6ff45" stroke-width="4"/><circle cx="41" cy="33" r="3" fill="#c6ff45"/></svg>',
  )

function createWallet() {
  const cluster = MAINNET ? 'mainnet' : 'devnet'
  const listeners = new Set()
  let accounts = []
  const toAccount = (publicKeyB64) => {
    const publicKey = unb64(publicKeyB64)
    return {
      address: getBase58Decoder().decode(publicKey),
      publicKey,
      chains: [CHAIN],
      features: FEATURES,
    }
  }
  const remember = (publicKeyB64) => {
    const account = toAccount(publicKeyB64)
    if (accounts[0]?.address !== account.address) {
      accounts = [account]
      listeners.forEach((fn) => fn({ accounts }))
    }
    return account
  }
  const call = async (method, args = {}) => {
    try {
      return await plugin()[method]({ ...args, cluster })
    } catch (error) {
      const message = String(error?.message || error)
      if (/cancel|declin|reject|denied/i.test(message))
        throw Object.assign(new Error('User rejected the request.'), { code: 4001 })
      if (/no_wallet|No Solana wallet/i.test(message))
        throw new Error(
          'Install Phantom, Solflare or another Solana wallet app on this phone, then try again.',
        )
      throw new Error(message)
    }
  }
  return {
    version: '1.0.0',
    name: 'Mobile Wallet',
    icon: ICON,
    chains: [CHAIN],
    get accounts() {
      return accounts
    },
    features: {
      'standard:connect': {
        version: '1.0.0',
        connect: async () => {
          remember((await call('authorize')).publicKey)
          return { accounts }
        },
      },
      'standard:disconnect': {
        version: '1.0.0',
        disconnect: async () => {
          accounts = []
          await call('disconnect').catch(() => {})
        },
      },
      'standard:events': {
        version: '1.0.0',
        on: (event, fn) => {
          if (event !== 'change') return () => {}
          listeners.add(fn)
          return () => listeners.delete(fn)
        },
      },
      'solana:signMessage': {
        version: '1.0.0',
        signMessage: async (...inputs) => {
          const out = []
          for (const { message } of inputs) {
            const r = await call('signMessage', { message: b64(message) })
            remember(r.publicKey)
            out.push({ signedMessage: message, signature: unb64(r.signature) })
          }
          return out
        },
      },
      'solana:signTransaction': {
        version: '1.0.0',
        supportedTransactionVersions: ['legacy', 0],
        signTransaction: async (...inputs) => {
          const out = []
          for (const { transaction, account } of inputs) {
            const r = await call('signTransaction', { transaction: b64(transaction) })
            if (account && toAccount(r.publicKey).address !== account.address)
              throw new Error(
                'Select the same Solana account you signed in with, or reconnect to sign in with a different account.',
              )
            out.push({ signedTransaction: unb64(r.transaction) })
          }
          return out
        },
      },
    },
  }
}

export async function registerNativeWallet() {
  if (!inNativeApp()) return false
  const { getWallets } = await import('@wallet-standard/app')
  getWallets().register(createWallet())
  return true
}
