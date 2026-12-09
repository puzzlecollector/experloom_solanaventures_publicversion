// Wallet discovery and the network boundary are separate from marketplace state.
// The MetaMask adapter uses its official core with an explicit devnet scope;
// connect-solana 2.1.1's generic signTransaction otherwise uses its current scope.
import { MAINNET, CHAIN, CAIP_SCOPE, PUBLIC_RPC } from '../network.js'
// Names kept for history: these follow the network this host serves.
export const DEVNET_CHAIN = CHAIN
export const DEVNET_SCOPE = CAIP_SCOPE
export const SIGNING_FEATURES = ['solana:signMessage', 'solana:signTransaction']

export const supportsWallet = (wallet) =>
  !!(
    wallet.chains?.includes(DEVNET_CHAIN) &&
    wallet.features?.['standard:connect'] &&
    SIGNING_FEATURES.every((feature) => wallet.features[feature]) &&
    wallet.features['solana:signTransaction'].supportedTransactionVersions?.includes(0)
  )

export function selectAccount(accounts, expectedAddress) {
  const candidates = accounts.filter(
    (account) =>
      account.chains?.includes(DEVNET_CHAIN) &&
      SIGNING_FEATURES.every((feature) => account.features?.includes(feature)),
  )
  const account = expectedAddress
    ? candidates.find((account) => account.address === expectedAddress)
    : candidates[0]
  if (!account)
    throw new Error(
      expectedAddress
        ? 'Select the same Solana account you signed in with, or reconnect to sign in with a different account.'
        : MAINNET
          ? 'Select a Solana account in your wallet.'
          : 'Select a Solana account with devnet support in your wallet.',
    )
  return account
}

export function walletError(error) {
  const code = error?.rpcCode ?? error?.code ?? error?.cause?.code
  if (code === 4001 || /user rejected|user denied|cancelled by user/i.test(error?.message || ''))
    return new Error(
      'You cancelled the wallet request. No new payment was submitted; you can try again.',
    )
  if (code === -32002)
    return new Error(
      'A wallet request is already open. Check the Phantom or MetaMask extension in Chrome.',
    )
  return error instanceof Error
    ? error
    : new Error('The wallet could not complete this request. Please reconnect.')
}

export async function availableWallets() {
  const { getWallets } = await import('@wallet-standard/app')
  const wallets = getWallets().get().filter(supportsWallet)
  return wallets.filter(
    (wallet, index) => wallets.findIndex((other) => other.name === wallet.name) === index,
  )
}

export async function watchWallets(listener) {
  const { getWallets } = await import('@wallet-standard/app')
  const registry = getWallets()
  const refresh = () => availableWallets().then(listener)
  const offRegister = registry.on('register', refresh),
    offUnregister = registry.on('unregister', refresh)
  window.addEventListener('focus', refresh)
  await refresh()
  return () => {
    offRegister()
    offUnregister()
    window.removeEventListener('focus', refresh)
  }
}

const base64 = (bytes) => btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
const unbase64 = (value) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0))

// Exported for contract tests with an injected official-client interface.
export function metamaskDevnetWallet(client, decode58) {
  const standard = client.getWallet(),
    listeners = new Set()
  let accounts = []
  const emit = () => listeners.forEach((listener) => listener({ accounts }))
  const verifyAccount = async (account) => {
    if (!accounts.some((current) => current.address === account.address))
      throw new Error('Reconnect your Solana wallet before signing.')
    const session = await client.core.getSession()
    if (
      !session?.sessionScopes?.[DEVNET_SCOPE]?.accounts?.includes(
        DEVNET_SCOPE + ':' + account.address,
      )
    )
      throw new Error('Solana devnet permission changed. Reconnect your wallet.')
  }
  standard.features['standard:events']?.on('change', (change) => {
    if (
      change.accounts &&
      accounts.length &&
      !change.accounts.some((account) => account.address === accounts[0].address)
    ) {
      accounts = []
      emit()
    }
  })
  return {
    version: '1.0.0',
    name: 'MetaMask',
    icon: standard.icon,
    chains: [DEVNET_CHAIN],
    get accounts() {
      return accounts
    },
    features: {
      'standard:connect': {
        version: '1.0.0',
        connect: async () => {
          await client.core.connect([DEVNET_SCOPE], [], {
            solana_accountChanged_notifications: true,
          })
          const session = await client.core.getSession()
          const permitted = session?.sessionScopes?.[DEVNET_SCOPE]?.accounts || []
          if (!permitted.length)
            throw new Error('Approve your Solana devnet account in MetaMask to continue.')
          const connected = await standard.features['standard:connect'].connect()
          const address = connected.accounts.find((account) =>
            permitted.includes(DEVNET_SCOPE + ':' + account.address),
          )?.address
          if (!address)
            throw new Error('The selected MetaMask account is not authorized for Solana devnet.')
          accounts = [
            {
              address,
              publicKey: decode58(address),
              chains: [DEVNET_CHAIN],
              features: SIGNING_FEATURES,
            },
          ]
          emit()
          return { accounts }
        },
      },
      'standard:disconnect': {
        version: '1.0.0',
        disconnect: async () => {
          accounts = []
          emit()
          await client.disconnect()
        },
      },
      'standard:events': {
        version: '1.0.0',
        on: (event, listener) => {
          if (event === 'change') listeners.add(listener)
          return () => listeners.delete(listener)
        },
      },
      'solana:signMessage': {
        version: '1.0.0',
        signMessage: async ({ account, message }) => {
          await verifyAccount(account)
          const result = await client.core.invokeMethod({
            scope: DEVNET_SCOPE,
            request: {
              method: 'signMessage',
              params: { account: { address: account.address }, message: base64(message) },
            },
          })
          return [
            {
              signedMessage: unbase64(result.signedMessage),
              signature: decode58(result.signature),
              signatureType: 'ed25519',
            },
          ]
        },
      },
      'solana:signTransaction': {
        version: '1.0.0',
        supportedTransactionVersions: [0],
        signTransaction: async ({ account, transaction, chain }) => {
          if (chain !== DEVNET_CHAIN)
            throw new Error(
              MAINNET ? 'Only Solana mainnet is supported.' : 'Only Solana devnet is supported.',
            )
          await verifyAccount(account)
          const result = await client.core.invokeMethod({
            scope: DEVNET_SCOPE,
            request: {
              method: 'signTransaction',
              params: {
                account: { address: account.address },
                transaction: base64(transaction),
                scope: DEVNET_SCOPE,
              },
            },
          })
          return [{ signedTransaction: unbase64(result.signedTransaction) }]
        },
      },
    },
  }
}

let metamaskPromise
export async function getMetaMaskWallet() {
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent))
    throw new Error(
      'MetaMask supports this devnet demo in its desktop extension. On your phone, use Phantom’s in-app browser or a test account.',
    )
  if (!metamaskPromise)
    metamaskPromise = (async () => {
      const [{ createSolanaClient }, { getBase58Encoder }] = await Promise.all([
        import('@metamask/connect-solana'),
        import('@solana/kit'),
      ])
      const client = await createSolanaClient({
        dapp: {
          name: MAINNET ? 'Experloom' : 'Experloom · Solana Devnet',
          url: location.origin,
          iconUrl: location.origin + '/token/livd.png',
        },
        api: { supportedNetworks: MAINNET ? { mainnet: PUBLIC_RPC } : { devnet: PUBLIC_RPC } },
        analytics: { enabled: false },
        skipAutoRegister: true,
      })
      return metamaskDevnetWallet(client, (value) => getBase58Encoder().encode(value))
    })().catch((error) => {
      metamaskPromise = null
      throw walletError(error)
    })
  return metamaskPromise
}

export function phantomBrowseURL() {
  return (
    'https://phantom.app/ul/browse/' +
    encodeURIComponent(location.href) +
    '?ref=' +
    encodeURIComponent(location.origin)
  )
}
