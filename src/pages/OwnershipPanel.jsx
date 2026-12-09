import { tr } from '../locale'
import { copyText } from '../browser'
import { randomId } from '../crypto'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  ArrowRight,
  Wallet,
  Fingerprint,
  Send,
  Download,
  Copy,
  Check,
  FileKey2,
  Database,
  LoaderCircle,
  History,
  FileText,
} from 'lucide-react'
import { Button, Eyebrow, EmptyState, Field, Modal, Pill, useUI } from '../components'
import { useStore, money, dateLabel, downloadJSON, downloadBlob, getFile } from '../store'
import { seedExperiences } from '../data'
import {
  TOKEN,
  PREVIEW_ACCOUNT,
  validAddress,
  shortAddress,
  sourceAddress,
  assetOwner,
  contentReference,
  hashRecord,
} from '../chain'
import { HashArt } from '../story'

export default function OwnershipPanel() {
  const { state, dispatch, notify } = useStore()
  const { openWallet } = useUI()
  const [transfer, setTransfer] = useState(null)
  const [recipient, setRecipient] = useState('')
  const [amount, setAmount] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState(null)
  const [access, setAccess] = useState(null)
  const [references, setReferences] = useState({})
  const assets = useMemo(() => [...state.listings, ...seedExperiences], [state.listings])
  const owned = assets.filter(
    (item) => assetOwner(state, item).toLowerCase() === PREVIEW_ACCOUNT.toLowerCase(),
  )
  useEffect(() => {
    let active = true
    Promise.all(assets.map(async (item) => [item.id, await contentReference(item)]))
      .then((entries) => {
        if (active) setReferences(Object.fromEntries(entries))
      })
      .catch(() => {
        if (active) notify('A local content reference could not be calculated.', 'error')
      })
    return () => {
      active = false
    }
  }, [assets, notify])
  const copy = async (value) => {
    try {
      await copyText(value)
      notify('Copied to clipboard')
    } catch {
      notify('Select and copy the displayed value.', 'error')
    }
  }
  const begin = (value) => {
    if (!state.wallet.connected) {
      openWallet()
      return
    }
    setTransfer(value)
    setRecipient('')
    setAmount('')
    setAccepted(false)
    setError('')
    setReceipt(null)
  }
  const submit = async (event) => {
    event.preventDefault()
    const to = recipient.trim()
    const tokens = Number(amount)
    if (!validAddress(to)) {
      setError('Enter a valid 0x wallet address with 40 hexadecimal characters.')
      return
    }
    if (to.toLowerCase() === PREVIEW_ACCOUNT.toLowerCase()) {
      setError('Use a different recipient address.')
      return
    }
    if (
      transfer === 'tokens' &&
      (!Number.isFinite(tokens) ||
        tokens <= 0 ||
        tokens > state.wallet.balance ||
        !/^\d+(\.\d{1,2})?$/.test(amount))
    ) {
      setError(
        'Enter an amount within your balance, with up to two decimal places for this preview.',
      )
      return
    }
    if (!accepted) {
      setError('Review and accept the local transfer terms.')
      return
    }
    if (
      transfer !== 'tokens' &&
      assetOwner(state, transfer).toLowerCase() !== PREVIEW_ACCOUNT.toLowerCase()
    ) {
      setError('Your wallet no longer owns this asset.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const record = {
        id: 'TRANSFER-' + randomId().slice(0, 8).toUpperCase(),
        type: transfer === 'tokens' ? 'token-transfer' : 'ownership-transfer',
        from: PREVIEW_ACCOUNT,
        to,
        date: new Date().toISOString(),
        demo: true,
        network: 'Local simulation; no blockchain transaction',
        ...(transfer === 'tokens'
          ? { amount: tokens, token: TOKEN.symbol, standard: TOKEN.standard }
          : {
              assetId: transfer.id,
              title: transfer.title,
              originalSource: sourceAddress(transfer),
              contentReference: references[transfer.id]?.cid,
              rights:
                'Transfer of the defined knowledge asset rights; original source attribution is retained.',
            }),
      }
      record.hash = await hashRecord(record)
      dispatch({
        type: transfer === 'tokens' ? 'TRANSFER_TOKENS' : 'TRANSFER_ASSET',
        payload: record,
      })
      setReceipt(record)
      notify(
        transfer === 'tokens'
          ? 'Demo LIVD transferred. Your balance is updated.'
          : 'Ownership transferred. The source stays attached.',
      )
    } catch {
      setError('The transfer record could not be created. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  const downloadManifest = (item) => {
    const reference = references[item.id]
    if (!reference) {
      notify('Content reference is still loading.', 'error')
      return
    }
    downloadBlob(
      new Blob([reference.bytes], { type: 'application/json' }),
      item.id + '-manifest.json',
    )
    notify('Manifest downloaded. Its bytes match the displayed CID.')
  }
  const downloadSource = async (file) => {
    try {
      const stored = await getFile(file.id)
      if (!stored) throw new Error('Missing file')
      downloadBlob(stored.blob, stored.name)
    } catch {
      notify('This source file is no longer in your browser storage.', 'error')
    }
  }
  return (
    <>
      <div className="workspace-heading ownership-workspace-heading">
        <div>
          <Eyebrow>{tr('YOUR KNOWLEDGE. YOUR VALUE.')}</Eyebrow>
          <h1>
            {tr('Ownership')}
            <br />
            {tr('you can move.')}
          </h1>
          <p>{tr('Your assets, your Lived tokens, and the history connecting them.')}</p>
        </div>
        <Link className="text-btn" to="/protocol">
          {tr('How the protocol works')}
          <ArrowUpRight size={15} />
        </Link>
      </div>
      <div className="ownership-wallet">
        <div className="ownership-wallet-balance">
          <span>
            <Wallet size={15} />
            {tr(' LIVED / SPL Token')}
          </span>
          <strong>
            {tr(
              new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(
                state.wallet.balance,
              ),
            )}
            <small>{tr('LIVD')}</small>
          </strong>
          <Pill>{tr('LOCAL DEMO TOKENS')}</Pill>
        </div>
        <div className="ownership-wallet-address">
          <span>{tr('YOUR PREVIEW WALLET')}</span>
          <code>{tr(PREVIEW_ACCOUNT)}</code>
          <button className="text-btn" onClick={() => copy(PREVIEW_ACCOUNT)}>
            {tr('Copy address')}
            <Copy size={13} />
          </button>
          <div>
            <Button variant="light" onClick={() => begin('tokens')}>
              {tr('Send LIVD')}
              <Send size={15} />
            </Button>
            <button className="text-btn" onClick={openWallet}>
              {tr('Add demo tokens')}
              <ArrowUpRight size={15} />
            </button>
          </div>
        </div>
      </div>
      <div className="ownership-inventory-heading">
        <h2>
          <Fingerprint size={20} />
          {tr('Knowledge you own')}
          <span>{tr(owned.length.toString().padStart(2, '0'))}</span>
        </h2>
        <Link to="/explore">
          {tr('Acquire an asset')}
          <ArrowUpRight size={15} />
        </Link>
      </div>
      {tr(
        owned.length ? (
          <div className="ownership-inventory">
            {owned.map((item, index) => (
              <article key={item.id} className="owned-asset">
                <div className="owned-asset-image">
                  <img src={item.image} alt={tr('')} />
                  <HashArt seed={index + 3} size={9} />
                </div>
                <div className="owned-asset-main">
                  <span>
                    {tr(item.category)}
                    {tr(' / ')}
                    {tr(item.isOwn ? 'CREATED BY YOU' : 'ACQUIRED')}
                  </span>
                  <Link to={`/experience/${item.id}`}>
                    <h3>
                      {tr(item.title)}
                      <ArrowUpRight size={17} />
                    </h3>
                  </Link>
                  <p>
                    {tr('Original source: ')}
                    {tr(item.contributor)}
                  </p>
                  <div className="owned-reference">
                    <Database size={12} />
                    <code title={tr(references[item.id]?.cid)}>
                      {tr(references[item.id]?.cid || 'Calculating content identifier…')}
                    </code>
                  </div>
                  <small>{tr('Local manifest CID · not pinned to IPFS')}</small>
                </div>
                <div className="owned-asset-actions">
                  <Button variant="dark" onClick={() => setAccess(item)}>
                    {tr('Access knowledge')}
                    <FileKey2 size={15} />
                  </Button>
                  <button className="text-btn" onClick={() => begin(item)}>
                    {tr('Transfer ownership')}
                    <ArrowRight size={14} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Fingerprint}
            title={tr('Your first knowledge asset starts here.')}
            text="Create an asset from something you know, or acquire one from a human contributor."
          >
            <Button to="/contribute">
              {tr('Create an asset')}
              <ArrowUpRight size={16} />
            </Button>
            <Button to="/explore" variant="dark-outline">
              {tr('Explore knowledge')}
              <ArrowUpRight size={16} />
            </Button>
          </EmptyState>
        ),
      )}
      <section className="ownership-history">
        <div className="ownership-inventory-heading">
          <h2>
            <History size={20} />
            {tr('Transfer history')}
          </h2>
          <span>{tr('LOCAL RECORDS')}</span>
        </div>
        {tr(
          state.assetTransfers.length ? (
            state.assetTransfers.map((record) => (
              <div className="ownership-history-row" key={record.id}>
                <Fingerprint size={18} />
                <div>
                  <strong>{tr(record.title)}</strong>
                  <span>
                    {tr(shortAddress(record.from))}
                    <ArrowRight size={12} />
                    {tr(shortAddress(record.to))}
                  </span>
                </div>
                <span>
                  {tr(record.type === 'purchase' ? 'ACQUIRED' : 'TRANSFERRED')}
                  <small>{tr(dateLabel(record.date))}</small>
                </span>
                <button
                  className="icon-btn"
                  aria-label={tr('Download transfer record for {0}', [record.title])}
                  onClick={() => downloadJSON(record, record.id + '.json')}
                >
                  <Download size={17} />
                </button>
              </div>
            ))
          ) : (
            <p className="ownership-history-empty">
              {tr('Your acquisition and ownership transfers will appear here.')}
            </p>
          ),
        )}
      </section>
      {tr(
        state.transactions.some((row) => row.type === 'token-transfer') && (
          <section className="ownership-history">
            <div className="ownership-inventory-heading">
              <h2>
                <Wallet size={20} />
                {tr('LIVD sent')}
              </h2>
              <span>{tr('SPL Token TRANSFER PREVIEW')}</span>
            </div>
            {state.transactions
              .filter((row) => row.type === 'token-transfer')
              .map((record) => (
                <div className="ownership-history-row" key={record.id}>
                  <Send size={18} />
                  <div>
                    <strong>{tr(money(Math.abs(record.amount)))}</strong>
                    <span>
                      {tr('To ')}
                      {tr(shortAddress(record.to))}
                    </span>
                  </div>
                  <span>{tr(dateLabel(record.date))}</span>
                  <button
                    className="icon-btn"
                    aria-label={tr('Download token transfer {0}', [record.id])}
                    onClick={() => downloadJSON(record.receipt || record, record.id + '.json')}
                  >
                    <Download size={17} />
                  </button>
                </div>
              ))}
          </section>
        ),
      )}
      <p className="ownership-preview-note">
        {tr(
          'This workspace simulates the exchange in your browser. LIVD has not been deployed. Transfers update local records; they do not send tokens, files, or rights to another person.',
        )}
      </p>
      {tr(
        transfer && (
          <Modal
            title={tr(
              receipt
                ? 'The transfer is recorded.'
                : transfer === 'tokens'
                  ? 'Send Lived tokens.'
                  : 'Transfer knowledge ownership.',
            )}
            onClose={() => setTransfer(null)}
          >
            {tr(
              receipt ? (
                <div className="transfer-receipt">
                  <div className="transfer-complete">
                    <Check size={27} />
                  </div>
                  <Eyebrow>{tr('LOCAL TRANSFER COMPLETE')}</Eyebrow>
                  <h3>
                    {tr(receipt.type === 'token-transfer' ? money(receipt.amount) : receipt.title)}
                  </h3>
                  <p>
                    {tr(
                      receipt.type === 'token-transfer'
                        ? 'Your preview token balance has been updated.'
                        : 'The current-owner record has changed. The original human source is preserved.',
                    )}
                  </p>
                  <dl className="receipt-fields">
                    <div>
                      <dt>{tr('From')}</dt>
                      <dd>{tr(shortAddress(receipt.from))}</dd>
                    </div>
                    <div>
                      <dt>{tr('To')}</dt>
                      <dd>{tr(shortAddress(receipt.to))}</dd>
                    </div>
                    <div>
                      <dt>{tr('Record')}</dt>
                      <dd>{tr(receipt.id)}</dd>
                    </div>
                  </dl>
                  <Button
                    className="full-width"
                    onClick={() => downloadJSON(receipt, receipt.id + '.json')}
                  >
                    {tr('Download transfer record')}
                    <Download size={16} />
                  </Button>
                  <button className="text-btn" onClick={() => setTransfer(null)}>
                    {tr('Return to my ownership')}
                    <ArrowRight size={15} />
                  </button>
                </div>
              ) : (
                <form onSubmit={submit}>
                  <p className="modal-description">
                    {tr(
                      transfer === 'tokens'
                        ? `Send demo LIVD from your preview balance of ${money(state.wallet.balance)}.`
                        : `Transfer the defined asset rights for “${transfer.title}”. Its source attribution stays attached.`,
                    )}
                  </p>
                  <Field
                    label="Recipient wallet address"
                    hint="An Ethereum-compatible 0x address. This preview changes local state only."
                  >
                    <input
                      value={recipient}
                      onChange={(event) => {
                        setRecipient(event.target.value)
                        setError('')
                      }}
                      placeholder={tr('0x…')}
                      autoComplete="off"
                      spellCheck={false}
                      maxLength={100}
                      required
                    />
                  </Field>
                  {tr(
                    transfer === 'tokens' && (
                      <Field label="Amount in LIVD">
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          max={state.wallet.balance}
                          value={amount}
                          onChange={(event) => {
                            setAmount(event.target.value)
                            setError('')
                          }}
                          placeholder={tr('25')}
                          required
                        />
                      </Field>
                    ),
                  )}
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={accepted}
                      onChange={(event) => setAccepted(event.target.checked)}
                    />
                    <span>
                      {tr(
                        transfer === 'tokens'
                          ? 'I understand these are demo tokens and no real funds will move.'
                          : 'I understand this changes the current owner in the local preview and removes this asset from my owned inventory.',
                      )}
                    </span>
                  </label>
                  {tr(
                    error && (
                      <p className="field-error" role="alert">
                        {tr(error)}
                      </p>
                    ),
                  )}
                  <Button className="full-width" type="submit" disabled={busy || !accepted}>
                    {tr(
                      busy ? (
                        <>
                          <LoaderCircle className="spin" size={16} />
                          {tr('Recording…')}
                        </>
                      ) : (
                        <>
                          {tr(transfer === 'tokens' ? 'Transfer demo LIVD' : 'Transfer ownership')}
                          <ArrowRight size={16} />
                        </>
                      ),
                    )}
                  </Button>
                </form>
              ),
            )}
          </Modal>
        ),
      )}
      {tr(
        access && (
          <Modal title={tr('The knowledge behind the asset.')} onClose={() => setAccess(null)} wide>
            <div className="asset-access-intro">
              <FileKey2 size={30} />
              <div>
                <Eyebrow>{tr('OWNED BY YOUR PREVIEW WALLET')}</Eyebrow>
                <h3>{tr(access.title)}</h3>
                <p>
                  {tr('Original source: ')}
                  {tr(access.contributor)}
                </p>
              </div>
            </div>
            <div className="content-reference-box">
              <span>{tr('CONTENT IDENTIFIER / LOCAL MANIFEST')}</span>
              <code>{tr(references[access.id]?.cid)}</code>
              <button className="text-btn" onClick={() => copy(references[access.id]?.cid || '')}>
                {tr('Copy CID')}
                <Copy size={13} />
              </button>
            </div>
            <pre className="asset-sample-code">{tr(JSON.stringify(access.sample, null, 2))}</pre>
            <Button className="full-width" onClick={() => downloadManifest(access)}>
              {tr('Download content manifest')}
              <Download size={16} />
            </Button>
            {tr(
              access.files?.length > 0 && (
                <div className="access-file-list">
                  {access.files.map((file) => (
                    <button key={file.id} className="text-btn" onClick={() => downloadSource(file)}>
                      <FileText size={14} />
                      {tr(file.name)}
                      <Download size={14} />
                    </button>
                  ))}
                </div>
              ),
            )}
            <p className="mini-note">
              {tr(
                'This is the actual local manifest and sample. Its CID is calculated from the downloadable bytes. Public pinning and encrypted content delivery require the production storage service.',
              )}
            </p>
          </Modal>
        ),
      )}
    </>
  )
}
