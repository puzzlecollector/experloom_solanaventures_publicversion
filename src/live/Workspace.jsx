import { MAINNET } from '../network.js'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  Download,
  FileText,
  LoaderCircle,
  Plus,
  Send,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import { Button, EmptyState, Eyebrow, Field, Modal, Pill, useUI } from '../components'
import {
  useStore,
  money,
  moneyTotals,
  dateLabel,
  downloadBlob,
  downloadJSON,
  getFile,
} from '../store'
import { tr } from '../locale'
import { licenseTypes } from '../data'
import { explorerURL } from './client'
import { DevnetNotice } from './UI'

export function LiveSettings() {
  const { state, dispatch, notify } = useStore()
  const [form, setForm] = useState(state.profile),
    [saving, setSaving] = useState(false)
  useEffect(() => setForm(state.profile), [state.address])
  const save = async (event) => {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      if (await dispatch({ type: 'PROFILE', payload: form }))
        notify('Your shared profile is updated.')
    } finally {
      setSaving(false)
    }
  }
  return (
    <>
      <div className="workspace-heading">
        <div>
          <Eyebrow>{tr('THE PERSON BEHIND THE PERSPECTIVE')}</Eyebrow>
          <h1>{tr('Your settings.')}</h1>
          <p>
            {tr('Your public contributor name and organization are saved in the shared database.')}
          </p>
        </div>
      </div>
      <DevnetNotice />
      <form className="settings-form" onSubmit={save}>
        <div className="form-two-columns">
          <Field label="Display name">
            <input
              required
              maxLength={60}
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </Field>
          <Field label="Organization / project">
            <input
              maxLength={120}
              value={form.organization}
              onChange={(event) => setForm({ ...form, organization: event.target.value })}
            />
          </Field>
        </div>
        <Field label="A little about you">
          <textarea
            rows={4}
            maxLength={1000}
            value={form.bio}
            onChange={(event) => setForm({ ...form, bio: event.target.value })}
          />
        </Field>
        <Button type="submit" variant="dark" disabled={!state.wallet.connected || saving}>
          {tr(saving ? 'Saving profile…' : 'Save profile')}
        </Button>
      </form>
      <div className="settings-data">
        <h2>{tr('Keep your records.')}</h2>
        <p>
          {tr(
            'Export your listings, licenses and receipts. Files are downloaded separately from your library. Browser test-wallet keys are not included in this export.',
          )}
        </p>
        <Button
          variant="dark-outline"
          onClick={() =>
            downloadJSON(
              {
                exportedAt: new Date().toISOString(),
                network: 'solana:devnet',
                note: 'Account records only. Does not include private wallet keys, sessions or source file bytes.',
                workspace: state,
              },
              'experloom-devnet-records.json',
            )
          }
        >
          <Download size={17} />
          {tr('Export workspace records')}
        </Button>
        <Link className="live-mint-link" to="/privacy">
          {tr('Privacy principles')}
          <ArrowUpRight size={16} />
        </Link>
      </div>
    </>
  )
}

const kindLabel = {
  purchase: 'Experience purchase',
  'fund-task': 'Task budget funded',
  payout: 'Contributor paid',
  'refund-task': 'Unused budget returned',
  faucet: 'Free test funds',
  transfer: 'LIVD transfer',
  'transfer-rights': 'Rights transfer',
}
function Ledger() {
  const { state } = useStore()
  return (
    <section className="live-ledger">
      <h2>{tr('Verified transactions')}</h2>
      {state.transactions.length ? (
        state.transactions.map((tx) => (
          <article key={tx.id}>
            <ShieldCheck size={22} />
            <div>
              <strong>{tr(kindLabel[tx.type] || tx.label)}</strong>
              <small>{dateLabel(tx.date)}</small>
            </div>
            <div className="live-ledger-amount">
              <strong>
                {tx.type === 'transfer-rights'
                  ? '—'
                  : (tx.amount > 0 ? '+' : tx.amount < 0 ? '−' : '') +
                    money(
                      Math.abs(tx.amount) || tx.receipt?.total || 0,
                      tx.currency || tx.receipt?.currency || 'LIVD',
                    )}
              </strong>
              {tx.type === 'payout' && tx.amount === 0 && <small>{tr('From task budget')}</small>}
            </div>
            <a href={explorerURL('tx', tx.signature)} target="_blank" rel="noreferrer">
              {tr('View transaction')}
              <ArrowUpRight size={17} />
            </a>
          </article>
        ))
      ) : (
        <p className="live-help">{tr('Your confirmed devnet payments will appear here.')}</p>
      )}
    </section>
  )
}
export function LiveOverview() {
  const { state } = useStore(),
    { openWallet } = useUI()
  const pending = state.operations.filter((op) =>
    ['preparing', 'prepared', 'submitted'].includes(op.status),
  )
  return (
    <>
      <div className="workspace-heading">
        <div>
          <Eyebrow>{tr('EXPERIENCE HAS VALUE')}</Eyebrow>
          <h1>{tr('Your shared workspace.')}</h1>
          <p>
            {tr('Your knowledge, funded tasks, licensed files and verified payments in one place.')}
          </p>
        </div>
        <Button onClick={openWallet} variant="dark-outline">
          <Wallet size={17} />
          {tr('Manage test wallet')}
        </Button>
      </div>
      <DevnetNotice />
      <div className="live-dashboard-grid">
        <div className="live-stat">
          <span>{tr('Devnet wallet balance')}</span>
          <strong>{moneyTotals(state.wallet.balances, 'SOL')}</strong>
          <small>
            {tr(
              MAINNET
                ? 'Held in your own wallet on Solana.'
                : 'On-chain test tokens, not a cash balance.',
            )}
          </small>
        </div>
        <div className="live-stat">
          <span>{tr('Received from experiences')}</span>
          <strong>{moneyTotals(state.wallet.earningsBy, 'SOL')}</strong>
          <small>{tr('Already paid to your wallet. No withdrawal step.')}</small>
        </div>
        <div className="live-stat">
          <span>{tr('Your licensed experiences')}</span>
          <strong>{state.rights.length}</strong>
          <small>{tr('Files are available in your library.')}</small>
        </div>
      </div>
      {!!pending.length && (
        <div className="live-pending">
          <h3>{tr('A payment needs your attention.')}</h3>
          <p>{tr('Open your wallet to resume it safely. Do not create a second payment.')}</p>
          <Button onClick={openWallet}>
            {tr('Resume a pending payment')}
            <ArrowRight size={17} />
          </Button>
        </div>
      )}
      <div className="live-top-actions">
        <Button to="/companies#company-console" variant="dark">
          {tr('Post a paid task')}
          <Plus size={17} />
        </Button>
        <Button to="/requests#request-board" variant="dark-outline">
          {tr('Find paid tasks')}
          <ArrowRight size={17} />
        </Button>
        <Button to="/contribute" variant="dark-outline">
          {tr('Sell an experience')}
          <ArrowUpRight size={17} />
        </Button>
      </div>
      <Ledger />
    </>
  )
}
function FileList({ files, allowed = true }) {
  const { notify } = useStore(),
    [working, setWorking] = useState(null)
  const download = async (file) => {
    if (working) return
    setWorking(file.id)
    try {
      const stored = await getFile(file.id)
      downloadBlob(stored.blob, file.name)
    } catch (error) {
      notify(error.message || 'This file could not be downloaded. Please retry.', 'error')
    } finally {
      setWorking(null)
    }
  }
  return (
    <ul className="live-file-list">
      {files.map((file) => (
        <li key={file.id}>
          <FileText size={20} />
          <div>
            <strong>{file.name}</strong>
            <small>
              {Math.max(1, Math.ceil(file.size / 1024))} KB · {tr('Encrypted IPFS')}
            </small>
          </div>
          <button disabled={!allowed || !!working} onClick={() => download(file)}>
            {working === file.id ? (
              <LoaderCircle className="live-spin" size={17} />
            ) : (
              <Download size={17} />
            )}
            {tr(allowed ? 'Download file' : 'Access transferred')}
          </button>
        </li>
      ))}
    </ul>
  )
}
export function LiveLibrary() {
  const { state, experiences } = useStore(),
    [receipt, setReceipt] = useState(null)
  const rights = state.rights.filter(
    (right) =>
      right.scope !== 'ownership' || state.knowledgeOwners[right.asset_id] === state.address,
  )
  return (
    <>
      <div className="workspace-heading">
        <div>
          <Eyebrow>{tr('REAL FILES. CLEAR PERMISSION.')}</Eyebrow>
          <h1>{tr('Your knowledge library.')}</h1>
          <p>
            {tr(
              'Download the original files after a finalized payment. Each license retains its source and transaction record.',
            )}
          </p>
        </div>
        <Button to="/explore#knowledge-market" variant="dark-outline" arrow>
          {tr('Find an experience')}
        </Button>
      </div>
      <DevnetNotice />
      {rights.length ? (
        <div className="live-library-list">
          {rights.map((right) => {
            const item = experiences.find((e) => e.id === right.asset_id),
              purchase = state.purchases.find((p) => p.id === right.operation_id)
            if (!item) return null
            return (
              <article className="live-library-card" key={right.id}>
                <div className="live-library-head">
                  <img src={item.image} alt="" />
                  <div>
                    <Pill>{tr(licenseTypes[right.scope]?.label || right.scope)}</Pill>
                    <h2>{tr(item.title)}</h2>
                    <p>
                      {tr(item.contributor)} · {dateLabel(right.created_at)}
                    </p>
                  </div>
                </div>
                <FileList files={item.files || []} />
                <p className="live-data-terms">
                  {tr(licenseTypes[right.scope]?.detail)}
                  {item.synthetic && (
                    <>
                      <br />
                      {tr(
                        'Fictional teaching data for this demonstration, not a collected human dataset.',
                      )}
                    </>
                  )}
                </p>
                <div className="live-card-actions">
                  <a href={explorerURL('tx', right.signature)} target="_blank" rel="noreferrer">
                    {tr('View transaction')}
                    <ArrowUpRight size={16} />
                  </a>
                  {purchase && (
                    <button onClick={() => setReceipt(purchase)}>
                      <FileText size={16} />
                      {tr('View receipt')}
                    </button>
                  )}
                  <Link to={`/experience/${item.id}`}>
                    {tr('View experience')}
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={FileText}
          title={tr('Your next idea has room to grow.')}
          text="License an experience to open its original files here."
        >
          <Button to="/explore#knowledge-market" variant="dark" arrow>
            {tr('Explore experiences')}
          </Button>
        </EmptyState>
      )}
      {receipt && (
        <Modal title={tr('Your verified receipt')} onClose={() => setReceipt(null)}>
          <Pill>{tr('FINALIZED · SOLANA DEVNET')}</Pill>
          <p className="live-help">
            {tr(
              'The transaction memo commits to the payment and license terms. The backend enforces file access for the selected license.',
            )}
          </p>
          <code className="live-rights-address">{receipt.signature}</code>
          <a
            className="btn btn-dark-outline"
            href={receipt.explorerUrl}
            target="_blank"
            rel="noreferrer"
          >
            {tr('View transaction')}
            <ArrowUpRight size={17} />
          </a>
          <Button
            className="full-width"
            onClick={() => downloadJSON(receipt, receipt.id + '-receipt.json')}
          >
            <Download size={17} />
            {tr('Download receipt')}
          </Button>
        </Modal>
      )}
    </>
  )
}
export function LiveContributions() {
  const { state, dispatch } = useStore()
  const own = state.listings.filter((item) => item.sourceAddress === state.address)
  return (
    <>
      <div className="workspace-heading">
        <div>
          <Eyebrow>{tr('WHAT ONLY YOU KNOW')}</Eyebrow>
          <h1>{tr('Your contributions.')}</h1>
          <p>
            {tr(
              'Shared listings and their real IPFS files are available across devices after wallet sign-in.',
            )}
          </p>
        </div>
        <Button to="/contribute" variant="dark">
          {tr('New contribution')}
          <Plus size={17} />
        </Button>
      </div>
      <DevnetNotice />
      {own.length ? (
        <div className="live-library-list">
          {own.map((item) => (
            <article className="live-library-card" key={item.id}>
              <div className="live-library-head">
                <img src={item.image} alt="" />
                <div>
                  <Pill>
                    {tr(
                      item.ownerAddress !== state.address
                        ? 'Ownership transferred'
                        : item.paused
                          ? 'Paused'
                          : 'Available',
                    )}
                  </Pill>
                  <h2>{tr(item.title)}</h2>
                  <p>
                    {money(item.price, item.currency)} · {tr('base license price')}
                  </p>
                </div>
              </div>
              <FileList files={item.files || []} allowed={item.ownerAddress === state.address} />
              <div className="live-card-actions">
                <Link to={`/experience/${item.id}`}>
                  {tr('View experience')}
                  <ArrowUpRight size={16} />
                </Link>
                {item.ownerAddress === state.address && (
                  <button onClick={() => dispatch({ type: 'LISTING_STATUS', payload: item.id })}>
                    {tr(item.paused ? 'Resume listing' : 'Pause listing')}
                  </button>
                )}
                <a
                  href={'https://ipfs.io/ipfs/' + item.contentReference}
                  target="_blank"
                  rel="noreferrer"
                >
                  {tr('View encrypted IPFS object')}
                  <ArrowUpRight size={16} />
                </a>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={FileText}
          title={tr('A useful experience starts with you.')}
          text="Publish an original account, a file or a teaching example with clear context and rights."
        >
          <Button to="/contribute" variant="dark" arrow>
            {tr('Sell an experience')}
          </Button>
        </EmptyState>
      )}
    </>
  )
}
export function LiveOwnership() {
  const { state, experiences, config, pay, busy, notify } = useStore(),
    { openWallet } = useUI()
  const [transfer, setTransfer] = useState(null),
    [to, setTo] = useState(''),
    [amount, setAmount] = useState(''),
    [accepted, setAccepted] = useState(false),
    [error, setError] = useState(''),
    [working, setWorking] = useState(false)
  const owned = experiences.filter((item) => item.ownerAddress === state.address)
  const begin = (item) => {
    if (!state.wallet.connected) return openWallet()
    setTransfer(item)
    setTo('')
    setAmount('')
    setAccepted(false)
    setError('')
  }
  const submit = async (event) => {
    event.preventDefault()
    if (!accepted || working || busy) return
    setWorking(true)
    setError('')
    try {
      await pay(transfer === 'tokens' ? 'transfer' : 'transfer-rights', {
        to: to.trim(),
        amount,
        assetId: transfer.id,
        accepted,
      })
      notify('Transfer finalized on Solana devnet.')
      setTransfer(null)
    } catch (error) {
      setError(error.message)
    } finally {
      setWorking(false)
    }
  }
  return (
    <>
      <div className="workspace-heading">
        <div>
          <Eyebrow>{tr('YOUR WALLET. YOUR RIGHTS.')}</Eyebrow>
          <h1>{tr('Payments & ownership.')}</h1>
          <p>
            {tr(
              'SOL pays for experiences; USDC, USDT or SOL pays for company tasks. A separate on-chain rights record identifies the knowledge asset and its permitted use.',
            )}
          </p>
        </div>
        <Button disabled variant="dark-outline" title={tr('LIVD (coming soon)')}>
          <Send size={17} />
          {tr('LIVD (coming soon)')}
        </Button>
      </div>
      <DevnetNotice />
      <div className="live-dashboard-grid">
        <div className="live-stat">
          <span>{tr('Devnet wallet balance')}</span>
          <strong>{moneyTotals(state.wallet.balances, 'SOL')}</strong>
        </div>
        <div className="live-stat">
          <span>{tr('Knowledge assets you own')}</span>
          <strong>{owned.length}</strong>
        </div>
        <div className="live-stat">
          <span>{tr('Payment currencies')}</span>
          <strong>SOL · USDC · USDT</strong>
          <small>{tr('LIVD (coming soon)')}</small>
        </div>
      </div>
      {(config?.program?.id || config?.token.mint) && (
        <a
          className="live-mint-link"
          href={explorerURL('address', config.program?.id || config.token.mint)}
          target="_blank"
          rel="noreferrer"
        >
          {tr(config.program ? 'Verify the Experloom program' : 'Verify the LIVD mint')}
          <ArrowUpRight size={17} />
        </a>
      )}
      <div className="live-library-list">
        {owned.map((item) => (
          <article className="live-library-card" key={item.id}>
            <div className="live-library-head">
              <img src={item.image} alt="" />
              <div>
                <Pill>{tr('You own this asset')}</Pill>
                <h2>{tr(item.title)}</h2>
                <p>
                  {tr('Original contributor')}: {tr(item.contributor)}
                </p>
              </div>
            </div>
            <FileList files={item.files || []} />
            <div className="live-data-terms">
              <span>{tr('Encrypted content identifier')}</span>
              <code className="live-rights-address">{item.contentReference}</code>
            </div>
            <div className="live-card-actions">
              <button onClick={() => begin(item)}>
                <Send size={16} />
                {tr('Transfer defined rights')}
              </button>
              <Link to={`/experience/${item.id}`}>
                {tr('View experience')}
                <ArrowUpRight size={16} />
              </Link>
            </div>
          </article>
        ))}
      </div>
      <Ledger />
      {transfer && (
        <Modal
          title={tr(transfer === 'tokens' ? 'Send test LIVD' : 'Transfer defined rights')}
          onClose={() => !working && setTransfer(null)}
        >
          <form className="live-transfer-form" onSubmit={submit}>
            <p className="live-help">
              {tr(
                transfer === 'tokens'
                  ? 'This sends LIVD on Solana devnet. The recipient receives test tokens with no monetary value.'
                  : 'The new wallet receives the defined asset rights and file access. Attribution and previously issued non-exclusive licenses remain. This transfer does not send LIVD.',
              )}
            </p>
            <Field label="Recipient Solana address">
              <input
                required
                autoComplete="off"
                value={to}
                onChange={(event) => setTo(event.target.value)}
                maxLength={44}
                spellCheck="false"
              />
            </Field>
            {transfer === 'tokens' && (
              <Field label="Amount in LIVD">
                <input
                  required
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="0.01"
                  max={state.wallet.balance}
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                />
              </Field>
            )}
            <label className="market-check">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(event) => setAccepted(event.target.checked)}
              />
              <span>{tr('I checked the recipient and authorize this devnet transfer.')}</span>
            </label>
            {error && (
              <p className="live-error" role="alert">
                {tr(error)}
              </p>
            )}
            <Button type="submit" variant="dark" disabled={!accepted || working || busy}>
              {tr(working ? 'Finalizing the transfer…' : 'Confirm transfer')}
              {working ? <LoaderCircle className="live-spin" size={17} /> : <Send size={17} />}
            </Button>
          </form>
        </Modal>
      )}
    </>
  )
}
