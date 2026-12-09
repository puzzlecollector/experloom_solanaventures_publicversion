import { MAINNET, DEVNET_DEMO_URL, MAINNET_URL } from '../network.js'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Check,
  CheckCheck,
  Copy,
  Download,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react'
import { Button, Modal, Field, Pill, useUI } from '../components'
import { useStore, money, moneyTotals, priceFor, downloadJSON } from '../store'
import { tr } from '../locale'
import { copyText } from '../browser'
import { canPurchase, shortAddress } from '../chain'
import { licenseTypes } from '../data'
import { availableWallets, explorerURL, startEmailLogin, exportBrowserKey } from './client'
import { language } from '../locale'
import { watchWallets, phantomBrowseURL, walletError } from './wallets'

const here = () => encodeURIComponent(window.location.href),
  ref = () => encodeURIComponent(window.location.origin)
const SUGGESTED_WALLETS = [
  { name: 'Phantom', download: 'https://phantom.com/download', browse: () => phantomBrowseURL() },
  {
    name: 'Solflare',
    download: 'https://solflare.com/download',
    browse: () => `https://solflare.com/ul/v1/browse/${here()}?ref=${ref()}`,
  },
  { name: 'Backpack', download: 'https://backpack.app/download' },
]

export function DevnetNotice() {
  const { state, config, loading, connectionError, refresh, busy } = useStore()
  const { openWallet } = useUI()
  return (
    <div className="live-notice" role="status">
      <span className="live-network">
        <i />
        {tr('SOLANA DEVNET')}
      </span>
      <div>
        <strong>{tr('Real test transactions. No real-money payments.')}</strong>
        <p>
          {tr(
            connectionError ||
              (loading
                ? 'Connecting to the shared marketplace…'
                : 'Devnet test USDC, USDT and SOL have no monetary value. Uploaded files are encrypted on IPFS; access follows the agreed license.'),
          )}
        </p>
        {config && (
          <small>
            {tr(
              config.program
                ? 'Task escrow, ownership, licenses and creator consent are enforced by the on-chain Experloom program.'
                : 'Task escrow and the rights registry are managed by the backend in this release.',
            )}
          </small>
        )}
        {config && (
          <small>
            <a href={MAINNET ? DEVNET_DEMO_URL : MAINNET_URL} target="_blank" rel="noreferrer">
              {tr(
                MAINNET
                  ? 'Try it free on the devnet demo →'
                  : 'Live on Solana mainnet: experloom.com →',
              )}
            </a>
          </small>
        )}
      </div>
      <button
        className="btn btn-dark-outline"
        disabled={busy}
        onClick={connectionError ? () => refresh().catch(() => {}) : openWallet}
      >
        {tr(
          connectionError
            ? 'Retry connection'
            : state.wallet.connected
              ? 'Manage test wallet'
              : MAINNET
                ? 'Connect wallet'
                : 'Get started free',
        )}
        {connectionError ? <RefreshCw size={17} /> : <Wallet size={17} />}
      </button>
    </div>
  )
}

export function PaymentProgress() {
  const { payment, busy, clearPayment } = useStore()
  if (!payment) return null
  return (
    <div
      className={`live-payment-progress ${busy ? 'pending' : 'complete'}`}
      role="status"
      aria-live="polite"
    >
      {busy ? <LoaderCircle className="live-spin" size={21} /> : <CheckCheck size={21} />}
      <div>
        <strong>{tr(payment.phase)}</strong>
        {payment.explorerUrl && (
          <a href={payment.explorerUrl} target="_blank" rel="noreferrer">
            {tr('View transaction')}
            <ArrowUpRight size={15} />
          </a>
        )}
      </div>
      {!busy && (
        <button
          className="icon-btn"
          aria-label={tr('Dismiss payment status')}
          onClick={clearPayment}
        >
          <X size={19} />
        </button>
      )}
    </div>
  )
}

export function LiveWalletModal({ onClose }) {
  const {
    state,
    authenticate,
    disconnect,
    faucet,
    pay,
    busy,
    config,
    notify,
    refresh,
    balanceError,
  } = useStore()
  const [wallets, setWallets] = useState([]),
    [working, setWorking] = useState(false),
    [error, setError] = useState('')
  useEffect(() => {
    let active = true,
      unwatch
    const discover = () =>
      availableWallets()
        .then((value) => {
          if (active) setWallets(value)
        })
        .catch(() => {})
    watchWallets((value) => {
      if (active) setWallets(value)
    })
      .then((stop) => {
        if (active) unwatch = stop
        else stop()
      })
      .catch(() => {})
    const timer = setTimeout(discover, 1000)
    return () => {
      active = false
      clearTimeout(timer)
      unwatch?.()
    }
  }, [])
  const perform = async (action) => {
    if (working || busy) return
    setWorking(true)
    setError('')
    try {
      await action()
    } catch (error) {
      setError(walletError(error).message)
    } finally {
      setWorking(false)
    }
  }
  const pending = state.operations.filter((op) =>
    ['prepared', 'submitted', 'preparing'].includes(op.status),
  )
  const onPhone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  return (
    <Modal
      title={tr(state.wallet.connected ? 'Your Solana devnet wallet' : 'Sign in to Experloom')}
      onClose={onClose}
      className="live-wallet-modal"
    >
      {state.wallet.connected && (
        <div className="live-wallet-balance">
          <div className="live-wallet-icon">
            <Wallet size={28} />
          </div>
          <span>{tr('SOL · USDC · USDT · DEVNET')}</span>
          <strong>{moneyTotals(state.wallet.balances, 'SOL')}</strong>
          <p>{tr('Test tokens only. No monetary value.')}</p>
        </div>
      )}
      {state.wallet.connected && (
        <>
          <div className="live-wallet-identity">
            <strong>{state.profile.name}</strong>
            <code>{state.address}</code>
            <div>
              <button
                className="text-btn"
                onClick={() =>
                  copyText(state.address)
                    .then(() => notify('Wallet address copied'))
                    .catch(() => setError('Select and copy the displayed address.'))
                }
              >
                <Copy size={15} />
                {tr('Copy address')}
              </button>
              <a href={explorerURL('address', state.address)} target="_blank" rel="noreferrer">
                {tr('Solana Explorer')}
                <ExternalLink size={15} />
              </a>
            </div>
            {state.wallet.kind && state.wallet.kind !== 'wallet' && (
              <KeyExport address={state.address} notify={notify} />
            )}
          </div>
          <Link className="live-workspace-link" to="/workspace" onClick={onClose}>
            {tr('Workspace')}
            <ArrowUpRight size={16} />
          </Link>
          <div className="live-wallet-actions">
            {!MAINNET && (
              <Button
                variant="dark"
                disabled={working || busy || !config?.paymentsReady}
                onClick={() => perform(faucet)}
              >
                {tr('Get test USDC, USDT & SOL')}
                <ArrowUpRight size={17} />
              </Button>
            )}
            <button
              className="icon-btn"
              disabled={working || busy}
              onClick={() => perform(refresh)}
              aria-label={tr('Refresh wallet balance')}
            >
              <RefreshCw size={19} />
            </button>
          </div>
          <p className="live-help">
            {tr(
              MAINNET
                ? 'Experloom pays the network fee for every transaction. You approve each payment in your wallet.'
                : 'One free allocation per wallet each day. The project sponsors devnet transaction fees while its test balance lasts.',
            )}
          </p>
          {!!pending.length && (
            <section className="live-pending">
              <h3>{tr('Resume a pending payment')}</h3>
              {pending.map((op) => (
                <button
                  disabled={working || busy}
                  key={op.id}
                  onClick={() => perform(() => pay(null, {}, op.id))}
                >
                  <span>
                    {tr(op.kind)} · {money(op.amount, op.currency)}
                  </span>
                  <ArrowUpRight size={17} />
                </button>
              ))}
            </section>
          )}
        </>
      )}
      <div className="live-external-wallets">
        <h3>{tr('Your wallet is your account')}</h3>
        <p className="live-help">
          {tr(
            'Connect Phantom, Solflare, Backpack or any Solana wallet. SOL from your sales and USDC, USDT or SOL from completed tasks go directly to this Solana address.',
          )}
        </p>
        <div className="live-wallet-choices">
          {[...wallets]
            .sort((a, b) => (b.name === 'Phantom') - (a.name === 'Phantom'))
            .map((wallet) => (
              <button
                key={wallet.name}
                data-wallet={wallet.name}
                disabled={working || busy}
                onClick={() => perform(() => authenticate(wallet))}
              >
                <img src={wallet.icon} alt="" />
                <span>
                  <strong>{wallet.name}</strong>
                  <small>{tr('Detected · Solana')}</small>
                </span>
                <ArrowUpRight size={19} />
              </button>
            ))}
          {!onPhone && !wallets.some((wallet) => wallet.name === 'MetaMask') && (
            <button
              data-wallet="MetaMask"
              disabled={working || busy}
              onClick={() => perform(() => authenticate({ name: 'MetaMask' }))}
            >
              <Wallet size={28} />
              <span>
                <strong>MetaMask</strong>
                <small>{tr('Solana · desktop extension')}</small>
              </span>
              <ArrowUpRight size={19} />
            </button>
          )}
          {!window.Capacitor?.isNativePlatform?.() &&
            SUGGESTED_WALLETS.filter(
              (item) => !wallets.some((wallet) => wallet.name === item.name),
            ).map((item) => (
              <a
                key={item.name}
                data-wallet={item.name}
                href={onPhone && item.browse ? item.browse() : item.download}
                target={onPhone ? undefined : '_blank'}
                rel="noreferrer"
              >
                <Wallet size={28} />
                <span>
                  <strong>{item.name}</strong>
                  <small>{tr(onPhone ? 'Open in app' : 'Install')}</small>
                </span>
                <ArrowUpRight size={19} />
              </a>
            ))}
        </div>
        <p className="live-help">
          {tr(
            'Sign-in asks for a message signature, with no payment. Every purchase or transfer asks for your approval. Your wallet keeps its private keys.',
          )}
        </p>
        <details className="live-wallet-guide">
          <summary>{tr('Wallet setup & receiving payments')}</summary>
          <p>
            {tr(
              'Phantom: enable Testnet Mode in Settings, then select Solana Devnet. MetaMask: use an up-to-date Chrome extension with a Solana account; this app requests devnet permission.',
            )}
          </p>
          <p>
            {tr(
              'Click Get test USDC, USDT & SOL after signing in. The site pays every network fee, so you never need SOL for fees. If a test token is hidden in your wallet, verify your balance on Solana Explorer.',
            )}
          </p>
          <p>
            {tr(
              'On mobile, open this site inside Phantom. MetaMask’s mobile app does not support this Solana devnet demo; the browser test accounts also work on phones.',
            )}
          </p>
        </details>
        <button
          className="text-btn"
          disabled={working || busy}
          onClick={() => perform(async () => setWallets(await availableWallets()))}
        >
          <RefreshCw size={16} />
          {tr('Refresh installed wallets')}
        </button>
      </div>
      {!state.wallet.connected && config?.emailLogin && (
        <EmailSignIn disabled={working || busy} perform={perform} />
      )}
      {MAINNET ? (
        <div className="live-account-options">
          <h3>{tr('Try it free first')}</h3>
          <p>
            {tr(
              'The devnet demo has free test USDC, USDT and SOL and sample accounts for both sides of the marketplace.',
            )}
          </p>
          <a
            className="live-workspace-link"
            href={DEVNET_DEMO_URL}
            target="_blank"
            rel="noreferrer"
          >
            {tr('Open the devnet demo')}
            <ArrowUpRight size={16} />
          </a>
        </div>
      ) : (
        <div className="live-account-options">
          <h3>
            {tr(
              state.wallet.connected ? 'Switch test accounts' : 'Try both sides of the marketplace',
            )}
          </h3>
          <p>
            {tr(
              'Each role has a separate wallet and shared server account. Create a task as the AI team, then submit as the contributor.',
            )}
          </p>
          <div className="live-role-buttons">
            <button
              disabled={working || busy}
              onClick={() => perform(() => authenticate('company'))}
            >
              <span>{tr('AI team')}</span>
              <strong>{tr('Buy data. Fund tasks.')}</strong>
              <ArrowUpRight size={20} />
            </button>
            <button
              disabled={working || busy}
              onClick={() => perform(() => authenticate('contributor'))}
            >
              <span>{tr('Contributor')}</span>
              <strong>{tr('Share knowledge. Earn SOL & USDC.')}</strong>
              <ArrowUpRight size={20} />
            </button>
          </div>
          <p className="live-help">
            {tr(
              'Test-wallet keys stay in this browser. Clearing browser data loses access. Use an external wallet for an account you want to keep.',
            )}
          </p>
        </div>
      )}
      {(error || balanceError) && (
        <p className="live-error" role="alert">
          {tr(error || balanceError)}
        </p>
      )}
      {(working || busy) && (
        <p className="live-working" role="status">
          <LoaderCircle size={18} className="live-spin" />
          {tr('Working on Solana devnet…')}
        </p>
      )}
      {state.wallet.connected && (
        <button
          className="text-btn live-disconnect"
          disabled={working || busy}
          onClick={() => perform(disconnect)}
        >
          {tr('Disconnect wallet')}
        </button>
      )}
      {config?.paymentsReady && (
        <a
          className="live-mint-link"
          href={explorerURL('address', config.program?.id || config.token.mint)}
          target="_blank"
          rel="noreferrer"
        >
          {tr(config.program ? 'Verify the Experloom program' : 'Verify the LIVD mint')}
          <ArrowUpRight size={15} />
        </a>
      )}
    </Modal>
  )
}

export function LiveCartModal({ onClose, onWallet }) {
  const { state, dispatch, experiences, checkout, busy, notify } = useStore()
  const [accepted, setAccepted] = useState(false),
    [organization, setOrganization] = useState(state.profile.organization || ''),
    [receipt, setReceipt] = useState(null),
    [error, setError] = useState(''),
    [working, setWorking] = useState(false)
  const lines = state.cart
    .map((line) => ({ ...line, item: experiences.find((item) => item.id === line.datasetId) }))
    .filter((line) => line.item)
  const unavailable =
    lines.some(
      (line) =>
        !canPurchase(state, line.item) ||
        (line.license !== 'ownership' &&
          state.rights.some(
            (right) => right.asset_id === line.item.id && right.scope === line.license,
          )),
    ) || lines.length !== state.cart.length
  const total = lines.reduce((sum, line) => sum + priceFor(line.item, line.license), 0)
  const buy = async () => {
    if (working || busy || !accepted) return
    setWorking(true)
    setError('')
    try {
      setReceipt(
        await checkout({ organization: organization.trim() || 'Individual researcher', accepted }),
      )
    } catch (error) {
      setError(error.message)
    } finally {
      setWorking(false)
    }
  }
  return (
    <Modal
      title={tr(receipt ? 'Your payment is finalized.' : 'Your knowledge bag')}
      onClose={onClose}
      className="live-cart-modal"
    >
      {receipt ? (
        <div className="live-checkout-success">
          <div className="success-orbit">
            <CheckCheck size={34} />
          </div>
          <Pill>{tr('FINALIZED · SOLANA DEVNET')}</Pill>
          <h3>{tr('The experience is yours to use.')}</h3>
          <p>
            {tr(
              'The seller received SOL directly from the Experloom program. Your account can now download the encrypted IPFS files under the agreed rights.',
            )}
          </p>
          <div className="live-receipt-list">
            {receipt.items?.map((item) => (
              <div key={item.datasetId}>
                <Check size={18} />
                <span>
                  {tr(item.title)}
                  <small>{tr(licenseTypes[item.license].label)}</small>
                </span>
              </div>
            ))}
          </div>
          <a
            className="btn btn-dark-outline"
            href={receipt.explorerUrl}
            target="_blank"
            rel="noreferrer"
          >
            {tr('View transaction')}
            <ArrowUpRight size={17} />
          </a>
          <Button to="/workspace/library" onClick={onClose} variant="dark">
            {tr('Open your files')}
            <Download size={17} />
          </Button>
          <button
            className="text-btn"
            onClick={() => downloadJSON(receipt, receipt.id + '-receipt.json')}
          >
            {tr('Download receipt')}
          </button>
        </div>
      ) : (
        <>
          <p className="live-help">
            {tr(
              'Pay in SOL on Solana devnet. The Experloom program sends 90% to the seller and 10% platform fee; resales also pay the original creator a royalty. Network fees are covered by Experloom.',
            )}
          </p>
          {!lines.length ? (
            <div className="live-empty">
              <h3>{tr('Your bag is ready for an idea.')}</h3>
              <Button to="/explore#knowledge-market" onClick={onClose} variant="dark">
                {tr('Explore experiences')}
              </Button>
            </div>
          ) : (
            <>
              <div className="live-cart-lines">
                {lines.map(({ item, license }) => (
                  <article key={item.id}>
                    <img src={item.image} alt="" />
                    <div>
                      <h3>{tr(item.title)}</h3>
                      <p>{tr(item.contributor)}</p>
                      <label className="sr-only" htmlFor={'license-' + item.id}>
                        {tr('License')}
                      </label>
                      <select
                        id={'license-' + item.id}
                        value={license}
                        onChange={(event) =>
                          dispatch({
                            type: 'CART_LICENSE',
                            payload: { id: item.id, license: event.target.value },
                          })
                        }
                      >
                        {Object.entries(licenseTypes)
                          .filter(([key]) => item.allowedLicenses?.includes(key))
                          .map(([key, value]) => (
                            <option key={key} value={key}>
                              {tr(value.label)}
                            </option>
                          ))}
                      </select>
                      <strong>{money(priceFor(item, license), item.currency)}</strong>
                    </div>
                    <button
                      className="icon-btn"
                      aria-label={tr('Remove {0}', [item.title])}
                      onClick={() => dispatch({ type: 'CART_REMOVE', payload: item.id })}
                    >
                      <X size={18} />
                    </button>
                  </article>
                ))}
              </div>
              <Field label="Licensee / organization">
                <input
                  value={organization}
                  maxLength={120}
                  placeholder={tr('Individual researcher')}
                  onChange={(event) => setOrganization(event.target.value)}
                />
              </Field>
              <div className="live-checkout-total">
                <span>{tr('Total')}</span>
                <strong>{money(total)}</strong>
              </div>
              <label className="market-check">
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(event) => setAccepted(event.target.checked)}
                />
                <span>
                  {tr(
                    'I accept the selected rights and usage limits. I understand this is devnet SOL with no monetary value.',
                  )}
                </span>
              </label>
              {unavailable && (
                <p className="live-error">
                  {tr('An experience is no longer available. Remove it before paying.')}
                </p>
              )}
              {lines.length > 3 && (
                <p className="live-error">
                  {tr('Purchase up to three experiences per transaction.')}
                </p>
              )}
              {state.wallet.connected ? (
                <Button
                  variant="dark"
                  className="full-width"
                  disabled={
                    !accepted ||
                    unavailable ||
                    lines.length > 3 ||
                    working ||
                    busy ||
                    total > (state.wallet.balances?.SOL ?? state.wallet.balance)
                  }
                  onClick={buy}
                >
                  {tr(working || busy ? 'Finalizing your purchase…' : 'Pay {0} on devnet', [
                    money(total),
                  ])}
                  {working || busy ? (
                    <LoaderCircle className="live-spin" size={18} />
                  ) : (
                    <ShieldCheck size={18} />
                  )}
                </Button>
              ) : (
                <Button variant="dark" className="full-width" onClick={onWallet}>
                  {tr(MAINNET ? 'Connect a wallet' : 'Connect or create a test wallet')}
                  <Wallet size={18} />
                </Button>
              )}
              {state.wallet.connected && (
                <p className="live-help">
                  {tr('Available balance: {0}', [
                    money(state.wallet.balances?.SOL ?? state.wallet.balance),
                  ])}
                  {!MAINNET && total > (state.wallet.balances?.SOL ?? state.wallet.balance) && (
                    <button className="text-btn" onClick={onWallet}>
                      {tr('Get test SOL')}
                    </button>
                  )}
                </p>
              )}
            </>
          )}
          {error && (
            <p className="live-error" role="alert">
              {tr(error)}
            </p>
          )}
        </>
      )}
    </Modal>
  )
}

function EmailSignIn({ disabled, perform }) {
  const { authenticateEmail } = useStore()
  const [email, setEmail] = useState(''),
    [code, setCode] = useState(''),
    [sent, setSent] = useState(false)
  const send = (event) => {
    event.preventDefault()
    perform(async () => {
      await startEmailLogin(email.trim(), language)
      setSent(true)
    })
  }
  const verify = (event) => {
    event.preventDefault()
    perform(() => authenticateEmail(email.trim(), code))
  }
  return (
    <div className="live-email-login">
      <h3>{tr('Or continue with email')}</h3>
      <p className="live-help">
        {tr(
          'We email you a 6-digit code. Your account gets its own Solana wallet, so you can receive payouts without installing anything. You can export the key to Phantom anytime.',
        )}
      </p>
      {!sent ? (
        <form onSubmit={send}>
          <input
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            aria-label={tr('Email address')}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Button variant="dark" disabled={disabled || !email.includes('@')}>
            {tr('Send code')}
          </Button>
        </form>
      ) : (
        <form onSubmit={verify}>
          <input
            required
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            placeholder="123456"
            aria-label={tr('6-digit code')}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
          />
          <Button variant="dark" disabled={disabled || code.length !== 6}>
            {tr('Sign in')}
          </Button>
          <button
            type="button"
            className="text-btn"
            onClick={() => {
              setSent(false)
              setCode('')
            }}
          >
            {tr('Use a different email')}
          </button>
        </form>
      )}
    </div>
  )
}

function KeyExport({ address, notify }) {
  const [key, setKey] = useState('')
  if (!key)
    return (
      <button
        className="text-btn live-key-export"
        onClick={() => exportBrowserKey(address).then((value) => value && setKey(value))}
      >
        <Download size={15} />
        {tr('Export private key (import into Phantom)')}
      </button>
    )
  return (
    <div className="live-key-box">
      <p className="live-help">
        {tr(
          'Anyone with this key controls the wallet. Never share it. Import it in Phantom → Add account → Import private key.',
        )}
      </p>
      <code>{key}</code>
      <button
        className="text-btn"
        onClick={() =>
          copyText(key)
            .then(() => notify('Private key copied'))
            .catch(() => {})
        }
      >
        <Copy size={15} />
        {tr('Copy key')}
      </button>
    </div>
  )
}
