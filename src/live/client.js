import { MAINNET, CHAIN, explorerSuffix } from '../network.js'
import { availableWallets, getMetaMaskWallet, selectAccount, walletError } from './wallets'
export { availableWallets } from './wallets'

export const encode64 = (bytes) => {
  let text = ''
  for (let i = 0; i < bytes.length; i += 8192)
    text += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(text)
}
export const decode64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))
export async function api(path, { method = 'GET', body, headers = {}, raw = false, signal } = {}) {
  const response = await fetch('/api/' + path, {
    method,
    credentials: 'same-origin',
    signal: signal || AbortSignal.timeout(110000),
    headers: {
      'X-Experloom-Client': '1',
      ...(body !== undefined && !raw ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: raw ? body : JSON.stringify(body) } : {}),
  })
  if (!response.headers.get('content-type')?.includes('application/json')) {
    if (response.ok && raw) return response
    throw new Error('The shared service is unavailable. Please try again shortly.')
  }
  const result = await response.json()
  if (!response.ok) {
    const error = new Error(result.error || 'This request could not be completed.')
    error.code = result.code
    error.status = response.status
    throw error
  }
  return result
}

let identityDB
function openIdentities() {
  if (!identityDB)
    identityDB = new Promise((resolve, reject) => {
      const request = indexedDB.open(
        MAINNET ? 'experloom-mainnet-wallets' : 'experloom-devnet-wallets',
        1,
      )
      request.onupgradeneeded = () =>
        request.result.createObjectStore('identities', { keyPath: 'address' })
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  return identityDB
}
async function identityRequest(mode, method, value) {
  const db = await openIdentities()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('identities', mode)
    const request = transaction
      .objectStore('identities')
      [method](...(value === undefined ? [] : [value]))
    let result
    request.onsuccess = () => {
      result = request.result
    }
    transaction.oncomplete = () => resolve(result)
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () =>
      reject(transaction.error || new Error('Browser storage is unavailable.'))
  })
}
export async function demoAccounts() {
  const accounts = await identityRequest('readonly', 'getAll')
  return accounts.map(({ address, name, role }) => ({ address, name, role }))
}
export async function ensureDemoAccount(role) {
  const previous = (await demoAccounts()).find((account) => account.role === role)
  if (previous) return previous
  const [{ ed25519 }, kit] = await Promise.all([
    import('@noble/curves/ed25519.js'),
    import('@solana/kit'),
  ])
  const seed = crypto.getRandomValues(new Uint8Array(32))
  const address = kit.getBase58Decoder().decode(ed25519.getPublicKey(seed))
  const name = role === 'company' ? 'Atlas AI · test team' : 'Alex · test contributor'
  await identityRequest('readwrite', 'put', { address, name, role, seed })
  return { address, name, role }
}
let externalWallet = null
let unwatchExternal = null
const selectedKey = 'experloom.connected-wallet'
function rememberWallet(wallet, account) {
  unwatchExternal?.()
  externalWallet = { wallet, account }
  try {
    sessionStorage.setItem(
      selectedKey,
      JSON.stringify({ name: wallet.name, address: account.address }),
    )
  } catch {}
  unwatchExternal = wallet.features['standard:events']?.on('change', (change) => {
    if (
      change.accounts &&
      !change.accounts.some((candidate) => candidate.address === account.address)
    ) {
      forgetWallet()
      window.dispatchEvent(new Event('experloom:wallet-changed'))
    }
  })
}
function forgetWallet() {
  unwatchExternal?.()
  unwatchExternal = null
  externalWallet = null
  try {
    sessionStorage.removeItem(selectedKey)
  } catch {}
}
async function authenticate(address, name, kind, sign) {
  const challenge = await api('auth/challenge', { method: 'POST', body: { address } })
  const signature = await sign(new TextEncoder().encode(challenge.message))
  return api('auth/verify', {
    method: 'POST',
    body: { id: challenge.id, address, name, kind, signature: encode64(signature) },
  })
}
export async function connectDemo(role) {
  const account = await ensureDemoAccount(role)
  const saved = await identityRequest('readonly', 'get', account.address)
  const { ed25519 } = await import('@noble/curves/ed25519.js')
  const result = await authenticate(account.address, account.name, 'demo', (message) =>
    ed25519.sign(message, saved.seed),
  )
  forgetWallet()
  if (role === 'company')
    await api('profile', {
      method: 'PATCH',
      body: { name: account.name, organization: 'Atlas AI · test team' },
    })
  return result
}
export async function connectExternal(wallet) {
  forgetWallet()
  if (wallet.name === 'MetaMask') wallet = await getMetaMaskWallet()
  const result = await wallet.features['standard:connect'].connect().catch((error) => {
    throw walletError(error)
  })
  const account = selectAccount(result.accounts)
  await authenticate(account.address, 'Solana member', 'wallet', async (message) => {
    const [signed] = await wallet.features['solana:signMessage']
      .signMessage({ account, message })
      .catch((error) => {
        throw walletError(error)
      })
    if (encode64(signed.signedMessage) !== encode64(message))
      throw new Error('The wallet changed the sign-in message. Use another supported wallet.')
    return signed.signature
  })
  rememberWallet(wallet, account)
  return { address: account.address }
}
export async function disconnectWallet() {
  await api('auth/logout', { method: 'POST', body: {} })
  const wallet = externalWallet?.wallet
  forgetWallet()
  if (wallet?.features['standard:disconnect'])
    await wallet.features['standard:disconnect'].disconnect().catch(() => {})
}
export async function signPayment(wire, address) {
  const saved = await identityRequest('readonly', 'get', address)
  if (saved) {
    const [kit, { ed25519 }] = await Promise.all([
      import('@solana/kit'),
      import('@noble/curves/ed25519.js'),
    ])
    const transaction = kit.getTransactionDecoder().decode(decode64(wire))
    if (!(address in transaction.signatures))
      throw new Error('The payment does not belong to your active wallet.')
    const signed = {
      ...transaction,
      signatures: {
        ...transaction.signatures,
        [address]: ed25519.sign(transaction.messageBytes, saved.seed),
      },
    }
    return encode64(kit.getTransactionEncoder().encode(signed))
  }
  if (!externalWallet || externalWallet.account.address !== address) {
    let selected
    try {
      selected = JSON.parse(sessionStorage.getItem(selectedKey))
    } catch {}
    if (!selected || selected.address !== address)
      throw new Error('Reconnect your wallet before signing this payment.')
    const wallet =
      selected.name === 'MetaMask'
        ? await getMetaMaskWallet()
        : (await availableWallets()).find((wallet) => wallet.name === selected.name)
    if (!wallet)
      throw new Error('Open your wallet extension and reconnect before signing this payment.')
    const connected = await wallet.features['standard:connect'].connect()
    rememberWallet(wallet, selectAccount(connected.accounts, address))
  }
  const account = selectAccount(externalWallet.wallet.accounts, address)
  const [result] = await externalWallet.wallet.features['solana:signTransaction']
    .signTransaction({ account, transaction: decode64(wire), chain: CHAIN })
    .catch((error) => {
      throw walletError(error)
    })
  return encode64(result.signedTransaction)
}
export async function uploadFile(file) {
  return api('files', {
    method: 'POST',
    body: file,
    raw: true,
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name),
    },
  })
}
export async function getRemoteFile(id) {
  const response = await api('files/' + encodeURIComponent(id), { raw: true })
  const name = decodeURIComponent(
    response.headers.get('content-disposition')?.match(/filename\*=UTF-8''(.+)$/)?.[1] ||
      'experience-file',
  )
  const type = response.headers.get('x-file-type') || 'application/octet-stream'
  return { blob: new Blob([await response.arrayBuffer()], { type }), name, type }
}
export const removeRemoteFile = (id) => api('files/' + encodeURIComponent(id), { method: 'DELETE' })
export const explorerURL = (type, value) =>
  `https://explorer.solana.com/${type}/${value}${explorerSuffix}`
export const startEmailLogin = (email, locale) =>
  api('auth/email/start', { method: 'POST', body: { email, locale } })
export async function verifyEmailLogin(email, code) {
  const result = await api('auth/email/verify', { method: 'POST', body: { email, code } })
  await identityRequest('readwrite', 'put', {
    address: result.address,
    name: result.email,
    role: 'email',
    seed: decode64(result.seed),
  })
  forgetWallet()
  return result
}
// Base58 64-byte secret key (seed + public key), the format Phantom/Solflare/Backpack import.
export async function exportBrowserKey(address) {
  const saved = await identityRequest('readonly', 'get', address)
  if (!saved) return null
  const [kit, { ed25519 }] = await Promise.all([
    import('@solana/kit'),
    import('@noble/curves/ed25519.js'),
  ])
  const secret = new Uint8Array(64)
  secret.set(saved.seed, 0)
  secret.set(ed25519.getPublicKey(saved.seed), 32)
  return kit.getBase58Decoder().decode(secret)
}
