import { signerFromSeed, balance, prepareTransfer, prepareInstructions, sendServerInstructions, validateSignedWire, transactionStatus, rpc, digest, unb64, tokenUnits, displayUnits, validSolanaAddress, explorer } from './chain.mjs'
import { fail, cleanText, id, now, row, rows, run, sql, safeJSON, rateLimit } from './security.mjs'
import * as P from './program.mjs'
import { isMainnet, chainId } from './network.mjs'
import { displayOf, currencyOfData, mintOf, balanceOf, unitsOf, NATIVE_SOL } from './currency.mjs'

/** On-chain mode: escrow, rights registry, royalties and consent are enforced by the Experloom program. */
export const onChain = (env) => !!env.EXPERLOOM_PROGRAM_ID

/** Register an asset on-chain (admin registers on the creator's behalf; consent stays with the creator). */
export async function ensureRegistered(env, asset) {
  if (asset.chain_address) return { experience: asset.chain_address, id: asset.chain_id }
  const cfg = await P.programConfig(env)
  const data = safeJSON(asset.data)
  const allowed = data.allowedLicenses || []
  const chainId = BigInt(asset.created_at) * 1000n + BigInt(Math.floor(Math.random() * 1000))
  const contentHash = P.hexBytes(await digest(`${asset.id}:${asset.content_cid}`))
  const price = (scope) => (allowed.includes(scope) ? priceUnits(asset.price_units, scope) : 0n)
  let uses = 0
  for (const scope of ['research', 'commercial', 'evaluation']) if (allowed.includes(scope)) uses |= P.USE[scope]
  if (allowed.includes('ownership')) uses |= P.USE.resale
  const royaltyBps = Math.min(Number(data.royaltyBps ?? 500), cfg.maxRoyaltyBps)
  let experience
  await sendServerInstructions(env, {
    sender: cfg.admin, serverAuthority: env.SOLANA_PAYER_SEED,
    build: async (payer, admin) => {
      const r = await P.createExperienceIx(env, {
        payer, registrar: admin, creator: asset.creator, mint: mintOf(env, currencyOfData(data)), id: chainId, contentHash,
        uri: `experloom:asset:${asset.id}`.slice(0, 200), salePrice: price('ownership'),
        licensePrices: [price('research'), price('commercial'), price('evaluation')], royaltyBps, allowedUses: uses,
      })
      experience = r.experience
      return [r.instruction]
    },
  })
  await run(env.DB, 'UPDATE assets SET chain_address=?,chain_id=? WHERE id=? AND chain_address IS NULL', experience, String(chainId), asset.id)
  return { experience, id: String(chainId) }
}
const contributionHash = async (application) => {
  const files = safeJSON(application.files, []).map((f) => f.sha256).filter(Boolean).sort()
  return P.hexBytes(await digest(files.length ? 'files:' + files.join(',') : 'note:' + application.id + ':' + application.note))
}

export const TERMS = {
  ownership: 'Transfer the defined rights in this contributed asset. Original attribution and previously granted non-exclusive licenses remain. A blockchain receipt does not establish rights the seller never held.',
  research: 'Internal evaluation and non-commercial research. No redistribution.',
  commercial: 'Train and evaluate commercial models within one organization. No raw-data resale.',
  evaluation: 'Benchmark and test models. No training or redistribution.',
}
const ratios = { ownership: 400n, research: 100n, commercial: 250n, evaluation: 60n }
export const priceUnits = (base, scope) => ((BigInt(base) / 10000n * ratios[scope] + 50n) / 100n) * 10000n
export function publicOperation(op) {
  const data = safeJSON(op.payload)
  return { id: op.id, kind: op.kind, status: op.status, wire: op.status === 'prepared' && !data.serverSigned ? op.wire : undefined,
    signature: op.signature, explorerUrl: op.signature ? explorer('tx', op.signature) : null, error: op.error,
    amount: displayOf(data.totalUnits || '0', data.currency || 'LIVD'), currency: data.currency || 'LIVD', serverSigned: !!data.serverSigned, createdAt: new Date(op.created_at).toISOString() }
}
async function requireTask(env, user, taskId) {
  const task = await row(env.DB, 'SELECT * FROM tasks WHERE id=? AND owner=?', String(taskId || ''), user.address)
  if (!task) fail(404, 'This task does not belong to your account.')
  if (task.pending_op) {
    const pending = await row(env.DB, 'SELECT * FROM operations WHERE id=?', task.pending_op)
    if (pending) await reconcile(env, pending)
    const fresh = await row(env.DB, 'SELECT * FROM tasks WHERE id=?', task.id)
    if (fresh.pending_op) fail(409, 'A payment for this task is still pending. Resume it in your wallet.', 'payment_pending')
    return fresh
  }
  return task
}
export async function prepareOperation(env, user, kind, body, requestKey) {
  if (!/^[A-Za-z0-9-]{16,80}$/.test(requestKey || '')) fail(400, 'A unique request key is required.')
  let existing = await row(env.DB, 'SELECT * FROM operations WHERE actor=? AND request_key=?', user.address, requestKey)
  if (existing) return publicOperation(existing)
  if (env.DEPLOYMENT_READY !== 'true' || (!onChain(env) && !env.LIVD_MINT) || !env.SOLANA_PAYER_SEED) fail(503, 'Payments are not configured yet.')
  await rateLimit(env.DB, 'operations:' + user.address, 80, 86400_000)
  await rateLimit(env.DB, 'sponsored-operations', 1500, 86400_000)
  const operationId = id('op-'), time = now()
  let payload = { actor: user.address, network: chainId(env), mint: env.LIVD_MINT, token: 'LIVD', termsVersion: isMainnet(env) ? 'mainnet-beta-1.0' : 'devnet-1.0' }
  let recipients = [], sender = user.address, serverAuthority, task, application, lockAssets = []
  if (kind === 'purchase') {
    if (!body.accepted || !Array.isArray(body.items) || !body.items.length || body.items.length > 3 || new Set(body.items.map(v => v.datasetId)).size !== body.items.length) fail(400, 'Accept the terms and choose one to three distinct experiences.')
    payload.organization = cleanText(body.organization || 'Individual researcher', 'Licensee', 1, 120)
    payload.items = []
    for (const line of body.items) {
      if (!Object.hasOwn(ratios, line.license)) fail(400, 'Choose a valid license.')
      const asset = await row(env.DB, 'SELECT * FROM assets WHERE id=?', String(line.datasetId || ''))
      if (!asset || asset.paused || asset.owner === user.address) fail(409, 'An experience is unavailable or already belongs to you.')
      const data = safeJSON(asset.data)
      if (!data.allowedLicenses.includes(line.license)) fail(400, 'This license is not offered for that experience.')
      if (line.license !== 'ownership' && await row(env.DB, 'SELECT id FROM rights WHERE asset_id=? AND holder=? AND scope=?', asset.id, user.address, line.license)) fail(409, 'You already hold this license. Open its files in your library.')
      const lock = await row(env.DB, 'SELECT o.* FROM asset_locks l JOIN operations o ON o.id=l.operation_id WHERE l.asset_id=?', asset.id)
      if (lock) { await reconcile(env, lock); if (await row(env.DB, 'SELECT asset_id FROM asset_locks WHERE asset_id=?', asset.id)) fail(409, 'Another purchase of this experience is awaiting confirmation. Please try again shortly.') }
      const currency = currencyOfData(data)
      if (payload.currency && payload.currency !== currency) fail(400, 'Check out experiences priced in one currency at a time.')
      payload.currency = currency
      let units = priceUnits(asset.price_units, line.license), chain = null
      if (onChain(env)) {
        const reg = await ensureRegistered(env, asset)
        const ex = await P.readExperience(env, reg.experience)
        if (!ex) fail(502, 'The on-chain record for this experience could not be read.')
        if (ex.consentRevoked) fail(409, 'The creator has revoked consent for new licenses of this experience.')
        if (ex.owner !== asset.owner) fail(409, 'The on-chain owner differs from the listing. Please refresh.')
        const tier = P.TIER[line.license]
        units = line.license === 'ownership' ? ex.salePrice : ex.licensePrices[tier]
        if (!units) fail(409, 'This right is not offered on-chain for that experience.')
        const cfg = await P.programConfig(env)
        const royaltyBps = ex.owner !== ex.creator ? ex.royaltyBps : 0
        const parts = P.split(units, cfg.feeBps, royaltyBps)
        chain = { experience: reg.experience, creator: ex.creator, owner: ex.owner, tier: tier ?? null, treasury: cfg.treasury,
          fee: String(parts.fee), royalty: String(parts.royalty), net: String(parts.net), feeBps: cfg.feeBps, royaltyBps }
      }
      const files = await rows(env.DB, 'SELECT id,name,media_type,size,sha256,cid FROM files WHERE asset_id=?', asset.id)
      payload.items.push({ datasetId: asset.id, title: data.title, contributor: data.contributor, image: data.image, license: line.license, terms: TERMS[line.license], price: displayOf(units, currency), currency, units: String(units), seller: asset.owner,
        originalSource: asset.creator, contentReference: asset.content_cid, contentStorage: 'Encrypted files pinned to public IPFS', ownershipTransferred: line.license === 'ownership',
        files: files.map(f => ({ id: f.id, name: f.name, type: f.media_type, size: f.size, sha256: f.sha256, cid: f.cid, server: true })), sample: data.sample, usageRestrictions: data.usageRestrictions || [], chain })
      recipients.push({ address: asset.owner, units: String(units) })
      lockAssets.push({ id: asset.id, owner: asset.owner, data: asset.data, price: asset.price_units, paused: asset.paused })
    }
  } else if (kind === 'fund-task') {
    task = await requireTask(env, user, body.taskId)
    if (!['draft', 'closed'].includes(task.status)) fail(409, 'This task is already funded.')
    if (new Date(safeJSON(task.data).deadline + 'T23:59:59Z').getTime() < time) fail(400, 'Update the deadline before funding this task.')
    const units = BigInt(task.reward_units) * BigInt(task.slots - task.accepted)
    if (units <= 0n) fail(409, 'All places have already been paid.')
    payload.taskId = task.id
    payload.currency = currencyOfData(safeJSON(task.data))
    if (onChain(env)) {
      const cfg = await P.programConfig(env)
      const places = task.slots - task.accepted
      const buyerPrice = P.buyerPriceUnits(task.reward_units, cfg.minMarginBps)
      const chainId = BigInt(time)
      payload.budgetUnits = String(units)
      payload.chain = { id: String(chainId), buyerPrice: String(buyerPrice), reward: String(task.reward_units), places,
        marginUnits: String((buyerPrice - BigInt(task.reward_units)) * BigInt(places)), minMarginBps: cfg.minMarginBps }
      payload.request = (await P.requestPda(env, user.address, chainId))
      payload.chain.request = payload.request
      recipients = [{ address: payload.request, units: String(buyerPrice * BigInt(places)) }]
    } else recipients = [{ address: env.ESCROW_ADDRESS, units: String(units) }]
  } else if (kind === 'payout') {
    application = await row(env.DB, 'SELECT * FROM applications WHERE id=?', String(body.applicationId || ''))
    if (!application) fail(404, 'Submission not found.')
    task = await requireTask(env, user, application.task_id)
    if (!body.checked) fail(400, 'Confirm that the contribution meets the published criteria.')
    if (application.status !== 'Submitted') fail(409, 'This contribution is not awaiting acceptance.')
    if (task.status !== 'open' || task.remaining_units < task.reward_units || task.accepted >= task.slots) fail(409, 'This task has no funded place available.')
    payload.taskId = task.id; payload.applicationId = application.id; payload.contributor = application.contributor
    payload.title = safeJSON(task.data).title; payload.scope = safeJSON(task.data).scope; payload.currency = currencyOfData(safeJSON(task.data))
    payload.files = safeJSON(application.files, []); payload.noteHash = await digest(application.note)
    if (onChain(env)) {
      if (!task.chain_request) fail(409, 'This task has no on-chain escrow. Fund it again.')
      const cfg = await P.programConfig(env)
      payload.chain = { request: task.chain_request, contentHash: Array.from(await contributionHash(application)).map(v => v.toString(16).padStart(2, '0')).join(''), treasury: cfg.treasury }
      payload.skipBalance = true // the program vault pays, not the reviewer's wallet
    } else {
      payload.serverSigned = true
      sender = env.ESCROW_ADDRESS; serverAuthority = env.SOLANA_ESCROW_SEED
    }
    recipients = [{ address: application.contributor, units: String(task.reward_units) }]
  } else if (kind === 'refund-task') {
    task = await requireTask(env, user, body.taskId)
    if (task.status !== 'open' || task.remaining_units <= 0) fail(409, 'This task has no unspent budget to refund.')
    if (await row(env.DB, "SELECT id FROM applications WHERE task_id=? AND status IN ('Submitted','Changes requested')", task.id)) fail(409, 'Finish pending reviews before closing this task.')
    payload.taskId = task.id
    payload.currency = currencyOfData(safeJSON(task.data))
    if (onChain(env)) {
      if (!task.chain_request) fail(409, 'This task has no on-chain escrow.')
      let left
      if (payload.currency === 'SOL') left = await P.requestSolBalance(env, task.chain_request)
      else {
        const info = await rpc(env, 'getTokenAccountBalance', [await P.ata(mintOf(env, payload.currency), task.chain_request), { commitment: 'confirmed' }]).catch(() => null)
        left = info?.value?.amount
      }
      payload.chain = { request: task.chain_request }
      payload.skipBalance = true
      recipients = [{ address: user.address, units: String(left ?? task.remaining_units) }]
    } else {
      payload.serverSigned = true
      sender = env.ESCROW_ADDRESS; serverAuthority = env.SOLANA_ESCROW_SEED
      recipients = [{ address: user.address, units: String(task.remaining_units) }]
    }
  } else if (kind === 'faucet') {
    if (isMainnet(env)) fail(404, 'Test tokens are only available on the devnet demo.')
    const day = new Date().toISOString().slice(0, 10)
    const claim = await row(env.DB, 'SELECT operation_id FROM faucet_claims WHERE address=? AND day=?', user.address, day)
    if (claim) return publicOperation(await row(env.DB, 'SELECT * FROM operations WHERE id=?', claim.operation_id))
    await rateLimit(env.DB, 'faucet-daily', 100, 86400_000)
    payload.day = day; payload.serverSigned = true
    sender = env.TREASURY_ADDRESS; serverAuthority = env.SOLANA_PAYER_SEED
    if (onChain(env)) {
      sender = (await signerFromSeed(env.SOLANA_PAYER_SEED)).address // faucet source = server wallet
      // Devnet test funds: 1,000 test USDC + 1,000 test USDT + 0.2 SOL (to buy SOL-priced experiences).
      payload.currency = 'USDC'; payload.skipBalance = true
      payload.grants = [{ currency: 'USDC', units: String(unitsOf(1000, 'USDC')) }, { currency: 'USDT', units: String(unitsOf(1000, 'USDT')) }, { currency: 'SOL', units: String(unitsOf('0.2', 'SOL')) }]
        .filter((g) => g.currency === 'SOL' || (g.currency === 'USDC' ? env.USDC_MINT : env.USDT_MINT))
      recipients = [{ address: user.address, units: String(unitsOf(1000, 'USDC')) }]
    } else recipients = [{ address: user.address, units: String(tokenUnits(1000)) }]
  } else if (kind === 'transfer') {
    if (onChain(env)) fail(409, 'LIVD transfers are coming soon.')
    if (!body.accepted || !validSolanaAddress(body.to) || body.to === user.address) fail(400, 'Confirm a different, valid Solana recipient address.')
    payload.to = body.to
    recipients = [{ address: body.to, units: String(tokenUnits(body.amount)) }]
  } else if (kind === 'transfer-rights') {
    if (!body.accepted || !validSolanaAddress(body.to) || body.to === user.address) fail(400, 'Confirm a different, valid Solana recipient address.')
    const asset = await row(env.DB, 'SELECT * FROM assets WHERE id=? AND owner=?', String(body.assetId || ''), user.address)
    if (!asset) fail(404, 'Your wallet does not own this asset.')
    payload.assetId = asset.id; payload.to = body.to; payload.title = safeJSON(asset.data).title
    payload.contentReference = asset.content_cid; payload.originalSource = asset.creator
    if (onChain(env)) {
      const reg = await ensureRegistered(env, asset)
      const ex = await P.readExperience(env, reg.experience)
      if (!ex || ex.owner !== user.address) fail(409, 'The on-chain owner differs from your wallet.')
      if (ex.consentRevoked) fail(409, 'The creator has revoked consent for this experience.')
      payload.chain = { experience: reg.experience }
    }
    lockAssets = [{ id: asset.id, owner: asset.owner, data: asset.data, price: asset.price_units, paused: asset.paused }]
  } else fail(400, 'Unsupported payment operation.')
  payload.totalUnits = recipients.reduce((sum, r) => sum + BigInt(r.units), 0n).toString()
  payload.sender = sender; payload.recipients = recipients
  if (!payload.skipBalance && BigInt(payload.totalUnits) > (onChain(env) && payload.currency ? await balanceOf(env, sender, payload.currency) : await balance(env, sender)))
    fail(409, isMainnet(env) ? `The wallet has insufficient ${payload.currency}. Add ${payload.currency} to your wallet and try again.` : `The wallet has insufficient ${payload.currency || 'LIVD'}. Use the test-token faucet in your wallet.`, 'insufficient_balance')
  const batch = [sql(env.DB, 'INSERT INTO operations(id,actor,kind,request_key,payload,created_at) VALUES(?,?,?,?,?,?)', operationId, user.address, kind, requestKey, JSON.stringify(payload), time)]
  for (const asset of lockAssets) batch.push(sql(env.DB, 'INSERT INTO asset_locks(asset_id,operation_id) SELECT id,? FROM assets WHERE id=? AND owner=? AND data=? AND price_units=? AND paused=?', operationId, asset.id, asset.owner, asset.data, asset.price, asset.paused))
  if (task) batch.push(sql(env.DB, "UPDATE tasks SET pending_op=? WHERE id=? AND pending_op IS NULL AND status=? AND remaining_units=? AND accepted=?", operationId, task.id, task.status, task.remaining_units, task.accepted))
  if (kind === 'faucet') batch.push(sql(env.DB, 'INSERT INTO faucet_claims(address,day,operation_id) VALUES(?,?,?)', user.address, payload.day, operationId))
  try { await env.DB.batch(batch) } catch { fail(409, 'Another request is already processing this payment. Refresh and try again.') }
  for (const asset of lockAssets) {
    if (!await row(env.DB, 'SELECT asset_id FROM asset_locks WHERE asset_id=? AND operation_id=?', asset.id, operationId)) {
      await failOperation(env, operationId, 'The listing changed before the payment was prepared.')
      fail(409, 'The listing changed. Review the updated terms before paying.')
    }
  }
  // The lock itself must belong to this operation before producing a spendable transaction.
  if (task && (await row(env.DB, 'SELECT pending_op FROM tasks WHERE id=?', task.id)).pending_op !== operationId) {
    await failOperation(env, operationId, 'A concurrent task payment took priority.')
    fail(409, 'Another payment for this task is in progress.')
  }
  if (application && (await row(env.DB, 'SELECT status FROM applications WHERE id=?', application.id)).status !== 'Submitted') {
    await failOperation(env, operationId, 'The contribution changed before payment preparation.')
    fail(409, 'This contribution is no longer awaiting payment.')
  }
  if (kind === 'refund-task' && await row(env.DB, "SELECT id FROM applications WHERE task_id=? AND status IN ('Submitted','Changes requested')", task.id)) {
    await failOperation(env, operationId, 'A contribution arrived before the task could close.')
    fail(409, 'Finish pending reviews before closing this task.')
  }
  try {
    const memo = `EXPERLOOM:1:${kind}:${operationId}:${await digest(JSON.stringify(payload))}`
    const prepared = onChain(env) && PROGRAM_KINDS.has(kind)
      ? await prepareInstructions(env, { sender, memo, serverAuthority, build: (payer, authority) => programInstructions(env, kind, payload, payer, authority) })
      : await prepareTransfer(env, { sender, recipients, memo, serverAuthority })
    await run(env.DB, "UPDATE operations SET wire=?,message_hash=?,signature=?,last_valid_height=?,status='prepared' WHERE id=? AND status='preparing'", prepared.wire, prepared.messageHash, prepared.signature, prepared.lastValidBlockHeight, operationId)
  } catch (error) { await failOperation(env, operationId, 'Could not prepare the Solana transaction.'); throw error }
  return publicOperation(await row(env.DB, 'SELECT * FROM operations WHERE id=?', operationId))
}

const PROGRAM_KINDS = new Set(['purchase', 'fund-task', 'payout', 'refund-task', 'transfer-rights', 'faucet'])
async function programInstructions(env, kind, payload, payer, authority) {
  const out = [], currency = payload.currency || 'LIVD', sol = currency === 'SOL'
  const mint = sol ? null : mintOf(env, currency)
  const ensure = async (owner) => out.push(P.ensureAta(payer, mint, owner, await P.ata(mint, owner)))
  if (kind === 'purchase') {
    for (const line of payload.items) {
      const c = line.chain
      if (sol) {
        out.push(line.license === 'ownership'
          ? await P.buyExperienceSolIx(env, { buyer: authority, experience: c.experience, seller: c.owner, creator: c.creator, treasury: c.treasury, maxPrice: line.units })
          : await P.buyLicenseSolIx(env, { payer, buyer: authority, experience: c.experience, owner: c.owner, creator: c.creator, treasury: c.treasury, tier: c.tier, maxPrice: line.units }))
        continue
      }
      for (const owner of new Set([c.owner, c.creator, c.treasury])) await ensure(owner)
      out.push(line.license === 'ownership'
        ? await P.buyExperienceIx(env, { buyer: authority, experience: c.experience, mint, seller: c.owner, creator: c.creator, treasury: c.treasury, maxPrice: line.units })
        : await P.buyLicenseIx(env, { payer, buyer: authority, experience: c.experience, mint, owner: c.owner, creator: c.creator, treasury: c.treasury, tier: c.tier, maxPrice: line.units }))
    }
  } else if (kind === 'fund-task') {
    const c = payload.chain
    const args = { payer, buyer: authority, id: BigInt(c.id), buyerPrice: BigInt(c.buyerPrice), reward: BigInt(c.reward), maxItems: c.places, uri: `experloom:task:${payload.taskId}`.slice(0, 200) }
    out.push((sol ? await P.createRequestSolIx(env, args) : await P.createRequestIx(env, { ...args, mint })).instruction)
  } else if (kind === 'payout') {
    const c = payload.chain
    const args = { payer, reviewer: authority, request: c.request, contributor: payload.contributor, treasury: c.treasury, contentHash: P.hexBytes(c.contentHash), uri: `experloom:application:${payload.applicationId}`.slice(0, 200) }
    if (sol) out.push(await P.approveDirectSolIx(env, args))
    else {
      for (const owner of [payload.contributor, c.treasury]) await ensure(owner)
      out.push((await P.approveDirectIx(env, { ...args, mint })).instruction)
    }
  } else if (kind === 'refund-task') {
    if (sol) out.push(P.closeRequestSolIx(env, { buyer: authority, request: payload.chain.request }))
    else {
      await ensure(authority.address)
      out.push(await P.closeRequestIx(env, { buyer: authority, request: payload.chain.request, mint }))
    }
  } else if (kind === 'transfer-rights') {
    out.push(P.transferOwnershipIx(env, { owner: authority, experience: payload.chain.experience, to: payload.to }))
  } else if (kind === 'faucet') {
    const { getTransferCheckedInstruction } = await import('@solana-program/token')
    const { getTransferSolInstruction } = await import('@solana-program/system')
    const to = payload.recipients[0].address
    for (const g of payload.grants) {
      if (g.currency === 'SOL') { out.push(getTransferSolInstruction({ source: authority, destination: to, amount: BigInt(g.units) })); continue }
      const m = mintOf(env, g.currency), dest = await P.ata(m, to)
      out.push(P.ensureAta(payer, m, to, dest))
      out.push(getTransferCheckedInstruction({ source: await P.ata(m, authority.address), mint: m, destination: dest, authority, amount: BigInt(g.units), decimals: 6 }))
    }
  }
  return out
}

export async function failOperation(env, operationId, message) {
  const op = await row(env.DB, 'SELECT * FROM operations WHERE id=?', operationId)
  if (!op || ['confirmed', 'failed'].includes(op.status)) return
  const data = safeJSON(op.payload)
  // This function is called only before broadcast or after a final chain failure/expiry.
  await env.DB.batch([
    sql(env.DB, "UPDATE operations SET status='failed',error=? WHERE id=? AND status<>'confirmed'", message, operationId),
    sql(env.DB, 'DELETE FROM asset_locks WHERE operation_id=?', operationId),
    sql(env.DB, 'UPDATE tasks SET pending_op=NULL WHERE pending_op=?', operationId),
    sql(env.DB, 'DELETE FROM faucet_claims WHERE operation_id=?', operationId),
  ])
}

export async function broadcastOperation(env, user, operationId, wire) {
  const op = await row(env.DB, 'SELECT * FROM operations WHERE id=? AND actor=?', operationId, user.address)
  if (!op) fail(404, 'Payment not found.')
  if (op.status === 'confirmed') return reconcile(env, op)
  if (op.status === 'failed') fail(409, op.error || 'This payment expired. Start a new payment.')
  if (!['prepared', 'submitted'].includes(op.status)) fail(409, 'This payment is still being prepared.')
  const data = safeJSON(op.payload)
  const signed = data.serverSigned ? op.wire : (wire || (op.status === 'submitted' ? op.wire : null))
  if (!signed) fail(400, 'Sign this transaction with your connected wallet.')
  try { await validateSignedWire(signed, op, data.sender) } catch { fail(400, 'The transaction signature or payment details could not be verified. Reconnect your wallet and resume the same payment.') }
  // Persist the exact signed bytes before RPC. Retry always broadcasts the SAME
  // signature, so timeouts cannot cause duplicate transfers or payouts.
  await run(env.DB, "UPDATE operations SET status='submitted',wire=? WHERE id=? AND status IN ('prepared','submitted')", signed, op.id)
  try {
    const signature = await rpc(env, 'sendTransaction', [signed, { encoding: 'base64', skipPreflight: false, preflightCommitment: 'confirmed', maxRetries: 3 }])
    if (signature !== op.signature) throw new Error('Unexpected transaction signature.')
  } catch (error) {
    console.warn('sendTransaction', op.kind, op.id, String(error?.message || error).slice(0, 400))
    // An ambiguous network result is not a failed payment. Reconciliation decides.
    await run(env.DB, 'UPDATE operations SET error=? WHERE id=? AND status<>?', 'Waiting for Solana confirmation. This payment can be resumed safely.', op.id, 'confirmed')
  }
  return reconcile(env, await row(env.DB, 'SELECT * FROM operations WHERE id=?', op.id))
}

export async function reconcile(env, op) {
  if (!op) return null
  if (['confirmed', 'failed'].includes(op.status)) {
    const result = publicOperation(op)
    if (op.status === 'confirmed') result.receipt = safeJSON((await row(env.DB, 'SELECT data FROM receipts WHERE id=?', op.id))?.data, null)
    return result
  }
  if (op.status === 'preparing') {
    if (now() - op.created_at > 120_000) await failOperation(env, op.id, 'Payment preparation timed out. Please start again.')
    return publicOperation(await row(env.DB, 'SELECT * FROM operations WHERE id=?', op.id))
  }
  const status = await transactionStatus(env, op.signature)
  if (status?.confirmationStatus === 'finalized') {
    if (status.err) await failOperation(env, op.id, 'Solana rejected this transaction. No payment was completed.')
    else await settle(env, op)
  }
  else if (!status) {
    const height = await rpc(env, 'getBlockHeight', [{ commitment: 'finalized' }])
    if (height > op.last_valid_height + 32) await failOperation(env, op.id, 'The unsigned or unconfirmed payment expired. Start a new payment.')
  }
  const fresh = await row(env.DB, 'SELECT * FROM operations WHERE id=?', op.id)
  const result = publicOperation(fresh)
  if (fresh.status === 'confirmed') result.receipt = safeJSON((await row(env.DB, 'SELECT data FROM receipts WHERE id=?', op.id))?.data, null)
  return result
}

async function settle(env, op) {
  const data = safeJSON(op.payload), time = now(), date = new Date(time).toISOString()
  const guard = "EXISTS(SELECT 1 FROM operations WHERE id=? AND status IN ('prepared','submitted'))"
  const batch = []
  const currency = data.currency || 'LIVD'
  // Legacy LIVD keeps the original single counter; on-chain currencies are tracked per currency.
  const earn = (units, who) => currency === 'LIVD'
    ? sql(env.DB, `UPDATE users SET earned_units=CAST(CAST(earned_units AS INTEGER)+CAST(? AS INTEGER) AS TEXT) WHERE address=? AND ${guard}`, Number(units), who, op.id)
    : sql(env.DB, `UPDATE users SET earnings=json_set(COALESCE(earnings,'{}'),'$.'||?,CAST(COALESCE(json_extract(earnings,'$.'||?),0) AS INTEGER)+?) WHERE address=? AND ${guard}`, currency, currency, Number(units), who, op.id)
  const receipt = { ...data, id: op.id, kind: op.kind, date, token: currency, paymentStandard: currency === 'SOL' ? 'Native SOL' : 'SPL Token', network: 'Solana devnet',
    mint: currency === 'SOL' ? NATIVE_SOL : (currency === 'LIVD' ? env.LIVD_MINT : mintOf(env, currency)), buyer: op.actor,
    total: displayOf(data.totalUnits, currency), signature: op.signature, explorerUrl: explorer('tx', op.signature), finalized: true, testnet: true,
    escrow: onChain(env) ? `Experloom program vault (PDA) · program ${env.EXPERLOOM_PROGRAM_ID}` : 'Backend-managed escrow; not a custom decentralized escrow program.',
    rightsRegistry: onChain(env) ? 'On-chain Experloom registry: ownership, licenses and creator consent are program accounts.' : 'Backend registry with a signed on-chain memo commitment.',
    program: onChain(env) ? env.EXPERLOOM_PROGRAM_ID : undefined, demo: false }
  delete receipt.serverSigned
  receipt.receiptHash = await digest(JSON.stringify(receipt))
  if (op.kind === 'purchase') {
    for (const line of data.items) {
      batch.push(sql(env.DB, `INSERT INTO rights(id,asset_id,holder,scope,operation_id,signature,created_at) SELECT ?,?,?,?,?,?,? WHERE ${guard} ON CONFLICT(asset_id,holder,scope) DO UPDATE SET operation_id=excluded.operation_id,signature=excluded.signature,created_at=excluded.created_at`, id('right-'), line.datasetId, op.actor, line.license, op.id, op.signature, time, op.id))
      if (line.license === 'ownership') batch.push(sql(env.DB, `UPDATE assets SET owner=?,paused=1 WHERE id=? AND owner=? AND ${guard}`, op.actor, line.datasetId, line.seller, op.id))
      // On-chain mode: seller receives the program's net; the creator receives the royalty.
      batch.push(earn(line.chain ? line.chain.net : line.units, line.seller))
      if (line.chain && BigInt(line.chain.royalty) > 0n) batch.push(earn(line.chain.royalty, line.chain.creator))
    }
  }
  if (op.kind === 'transfer-rights') {
    batch.push(sql(env.DB, `UPDATE assets SET owner=?,paused=1 WHERE id=? AND owner=? AND ${guard}`, data.to, data.assetId, op.actor, op.id))
    batch.push(sql(env.DB, `INSERT INTO rights(id,asset_id,holder,scope,operation_id,signature,created_at) SELECT ?,?,?,'ownership',?,?,? WHERE ${guard} ON CONFLICT(asset_id,holder,scope) DO UPDATE SET operation_id=excluded.operation_id,signature=excluded.signature,created_at=excluded.created_at`, id('right-'), data.assetId, data.to, op.id, op.signature, time, op.id))
  }
  if (op.kind === 'fund-task') batch.push(sql(env.DB, `UPDATE tasks SET remaining_units=remaining_units+?,status='open',pending_op=NULL,funding_signature=?,chain_request=? WHERE id=? AND pending_op=? AND ${guard}`, Number(data.budgetUnits || data.totalUnits), op.signature, data.chain?.request || null, data.taskId, op.id, op.id))
  if (op.kind === 'payout') {
    batch.push(sql(env.DB, `UPDATE tasks SET remaining_units=remaining_units-?,paid_units=paid_units+?,accepted=accepted+1,pending_op=NULL WHERE id=? AND pending_op=? AND ${guard}`, Number(data.totalUnits), Number(data.totalUnits), data.taskId, op.id, op.id))
    batch.push(sql(env.DB, `UPDATE applications SET status='Paid',receipt=?,reviewed_at=? WHERE id=? AND status='Submitted' AND ${guard}`, JSON.stringify(receipt), time, data.applicationId, op.id))
    batch.push(earn(data.totalUnits, data.contributor))
  }
  if (op.kind === 'refund-task') batch.push(sql(env.DB, `UPDATE tasks SET remaining_units=0,refunded_units=refunded_units+?,status='closed',pending_op=NULL,chain_request=NULL WHERE id=? AND pending_op=? AND ${guard}`, Number(data.totalUnits), data.taskId, op.id, op.id))
  batch.push(sql(env.DB, `INSERT INTO receipts(id,buyer,kind,data,created_at) SELECT ?,?,?,?,? WHERE ${guard} ON CONFLICT(id) DO NOTHING`, op.id, op.actor, op.kind, JSON.stringify(receipt), time, op.id))
  batch.push(sql(env.DB, 'DELETE FROM asset_locks WHERE operation_id=?', op.id))
  batch.push(sql(env.DB, "UPDATE operations SET status='confirmed',confirmed_at=?,error=NULL WHERE id=? AND status IN ('prepared','submitted')", time, op.id))
  // D1 batches are atomic. Every write is conditional on the unsettled operation;
  // concurrent polling cannot apply a payment twice.
  await env.DB.batch(batch)
}
