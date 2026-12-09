import test from 'node:test'
import assert from 'node:assert/strict'
import { DEVNET_CHAIN, DEVNET_SCOPE, SIGNING_FEATURES, supportsWallet, selectAccount, metamaskDevnetWallet, walletError } from '../src/live/wallets.js'

function fixture() {
  const address = 'HfcD5y9jpsG1K47n2QH9g6AQaPd5n9kaNwuiRBABLyvM'
  const account = { address, publicKey: new Uint8Array(32), chains: [DEVNET_CHAIN], features: SIGNING_FEATURES }
  const calls = [], listeners = []
  const state = { permitted: true }
  const client = {
    getWallet: () => ({ icon: 'data:image/png;base64,AA==', features: {
      'standard:events': { on: (event, callback) => listeners.push(callback) },
      'standard:connect': { connect: async () => ({ accounts: [account] }) },
    } }),
    core: {
      connect: async (...args) => calls.push({ connect: args }),
      getSession: async () => ({ sessionScopes: { [DEVNET_SCOPE]: { accounts: state.permitted ? [DEVNET_SCOPE + ':' + address] : [] } } }),
      invokeMethod: async request => { calls.push(request); return request.request.method === 'signMessage' ? { signedMessage: request.request.params.message, signature: 'test-signature' } : { signedTransaction: request.request.params.transaction } },
    },
    disconnect: async () => calls.push({ disconnect: true }),
  }
  return { wallet: metamaskDevnetWallet(client, () => new Uint8Array(32)), account, calls, state, listeners }
}

test('wallet selection requires a Solana devnet account and both signing features', () => {
  const { wallet, account } = fixture()
  assert.equal(supportsWallet(wallet), true)
  assert.equal(selectAccount([account]).address, account.address)
  assert.throws(() => selectAccount([{ ...account, chains: ['eip155:1'] }]), /Solana account/)
  assert.throws(() => selectAccount([account], 'another-account'), /same Solana account/)
  assert.throws(() => selectAccount([{ ...account, features: ['solana:signMessage'] }]), /Solana account/)
})

test('MetaMask login and transaction signing explicitly target devnet, never its default mainnet scope', async () => {
  const { wallet, account, calls } = fixture()
  await wallet.features['standard:connect'].connect()
  assert.deepEqual(calls[0].connect[0], [DEVNET_SCOPE])
  const message = new TextEncoder().encode('Sign in to Experloom')
  const signed = await wallet.features['solana:signMessage'].signMessage({ account, message })
  assert.deepEqual(signed[0].signedMessage, message)
  const transaction = new Uint8Array([1,2,3])
  const payment = await wallet.features['solana:signTransaction'].signTransaction({ account, transaction, chain: DEVNET_CHAIN })
  assert.deepEqual(payment[0].signedTransaction, transaction)
  assert.equal(calls[1].scope, DEVNET_SCOPE)
  assert.equal(calls[2].scope, DEVNET_SCOPE)
  assert.equal(calls[2].request.params.scope, DEVNET_SCOPE)
  await assert.rejects(wallet.features['solana:signTransaction'].signTransaction({ account, transaction, chain: 'solana:mainnet' }), /Only Solana devnet/)
  assert.equal(calls.length, 3)
})

test('MetaMask permission removal and account switching stop signing with the old account', async () => {
  const { wallet, account, state, listeners } = fixture()
  await wallet.features['standard:connect'].connect()
  state.permitted = false
  await assert.rejects(wallet.features['solana:signMessage'].signMessage({ account, message: new Uint8Array(1) }), /permission changed/)
  state.permitted = true
  let changes = 0
  wallet.features['standard:events'].on('change', () => changes++)
  listeners[0]({ accounts: [{ address: 'different-account' }] })
  assert.equal(changes, 1)
  assert.equal(wallet.accounts.length, 0)
  await assert.rejects(wallet.features['solana:signMessage'].signMessage({ account, message: new Uint8Array(1) }), /Reconnect/)
})

test('wallet cancellations and already-open extension requests have actionable messages', () => {
  assert.match(walletError({ rpcCode: 4001 }).message, /cancelled/)
  assert.match(walletError({ code: -32002 }).message, /already open/)
})
