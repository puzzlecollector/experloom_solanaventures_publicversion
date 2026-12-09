// Browser-test fixture only. This file is never imported into the application.
// It implements the public Wallet Standard boundary and signs with a disposable
// Ed25519 key. It is not a test of the installed Phantom extension itself.
(() => {
  const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
  const encode58 = bytes => {
    let value = 0n
    for (const byte of bytes) value = value * 256n + BigInt(byte)
    let result = ''
    while (value) { result = alphabet[Number(value % 58n)] + result; value /= 58n }
    for (const byte of bytes) { if (byte !== 0) break; result = '1' + result }
    return result
  }
  const keyName = '__experloom_test_wallet_key'
  const auditName = '__experloom_test_wallet_audit'
  const audit = JSON.parse(localStorage.getItem(auditName) || '{"connects":0,"messageSigns":0,"transactionSigns":0,"rejections":0,"chains":[]}')
  const saveAudit = () => localStorage.setItem(auditName, JSON.stringify(audit))
  const listeners = new Set()
  let keyPair, account, connected = false
  const initialize = async (replace = false) => {
    const saved = !replace && JSON.parse(localStorage.getItem(keyName) || 'null')
    if (saved) {
      keyPair = {
        privateKey: await crypto.subtle.importKey('jwk', saved.privateKey, 'Ed25519', true, ['sign']),
        publicKey: await crypto.subtle.importKey('jwk', saved.publicKey, 'Ed25519', true, ['verify']),
      }
    } else {
      keyPair = await crypto.subtle.generateKey('Ed25519', true, ['sign','verify'])
      localStorage.setItem(keyName, JSON.stringify({
        privateKey: await crypto.subtle.exportKey('jwk', keyPair.privateKey),
        publicKey: await crypto.subtle.exportKey('jwk', keyPair.publicKey),
      }))
    }
    const publicKey = new Uint8Array(await crypto.subtle.exportKey('raw', keyPair.publicKey))
    account = { address: encode58(publicKey), publicKey, chains: ['solana:devnet'], features: ['solana:signMessage','solana:signTransaction'] }
    return account
  }
  const ready = initialize()
  const sign = async message => new Uint8Array(await crypto.subtle.sign('Ed25519', keyPair.privateKey, message))
  const emit = () => listeners.forEach(listener => listener({ accounts: connected ? [account] : [] }))
  const wallet = {
    version: '1.0.0', name: 'Phantom',
    icon: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMiIgaGVpZ2h0PSIzMiI+PHJlY3Qgd2lkdGg9IjMyIiBoZWlnaHQ9IjMyIiBmaWxsPSIjYWJhOWZmIiByeD0iOCIvPjwvc3ZnPg==',
    chains: ['solana:devnet'],
    get accounts() { return connected && account ? [account] : [] },
    features: {
      'standard:connect': { version: '1.0.0', connect: async () => {
        await ready; connected = true; audit.connects++; saveAudit(); emit(); return { accounts: [account] }
      } },
      'standard:disconnect': { version: '1.0.0', disconnect: async () => { connected = false; emit() } },
      'standard:events': { version: '1.0.0', on: (event, listener) => { if (event === 'change') listeners.add(listener); return () => listeners.delete(listener) } },
      'solana:signMessage': { version: '1.0.0', signMessage: async ({ account: selected, message }) => {
        await ready
        if (!connected || selected.address !== account.address) throw new Error('Wrong test account')
        audit.messageSigns++; saveAudit()
        return [{ signedMessage: message, signature: await sign(message), signatureType: 'ed25519' }]
      } },
      'solana:signTransaction': { version: '1.0.0', supportedTransactionVersions: [0], signTransaction: async ({ account: selected, transaction, chain }) => {
        await ready
        if (!connected || selected.address !== account.address || chain !== 'solana:devnet') throw new Error('Wrong test signing scope')
        audit.chains.push(chain)
        if (window.__walletTest.rejectNext) {
          window.__walletTest.rejectNext = false; audit.rejections++; saveAudit()
          const error = new Error('User rejected the request'); error.code = 4001; throw error
        }
        const bytes = new Uint8Array(transaction)
        let position = 0
        const shortvec = () => { let value = 0, shift = 0, byte; do { byte = bytes[position++]; value |= (byte & 127) << shift; shift += 7 } while (byte & 128); return value }
        const signatureCount = shortvec(), signatureStart = position
        const messageStart = position + signatureCount * 64
        position = messageStart
        if (bytes[position++] !== 128) throw new Error('Expected a version-0 transaction')
        const required = bytes[position++]; position += 2
        const keyCount = shortvec(); let index = -1
        for (let i = 0; i < keyCount; i++) {
          if (i < required && encode58(bytes.subarray(position, position + 32)) === account.address) index = i
          position += 32
        }
        if (index < 0) throw new Error('Account is not an authorized signer')
        bytes.set(await sign(bytes.subarray(messageStart)), signatureStart + index * 64)
        audit.transactionSigns++; saveAudit()
        return [{ signedTransaction: bytes }]
      } },
    },
  }
  window.__walletTest = {
    audit, rejectNext: false,
    get address() { return account?.address },
    changeAccount: async () => { await initialize(true); connected = true; emit() },
  }
  const register = api => api.register(wallet)
  window.addEventListener('wallet-standard:app-ready', event => register(event.detail))
  window.dispatchEvent(new CustomEvent('wallet-standard:register-wallet', { detail: register }))
})()
