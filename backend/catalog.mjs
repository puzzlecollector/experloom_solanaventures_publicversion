import { validSolanaAddress, tokenUnits, displayUnits, balance, digest } from './chain.mjs'
import { fail, cleanText, id, now, row, rows, run, sql, safeJSON, rateLimit } from './security.mjs'
import { validateFiles, publicFile, storeEncryptedFile } from './storage.mjs'
import { publicOperation, ensureRegistered, onChain } from './operations.mjs'
import { CURRENCIES, TASK_CURRENCIES, EXPERIENCE_CURRENCY, MIN_UNITS, unitsOf, displayOf, currencyOfData, configuredCurrencies, balanceOf, mintOf } from './currency.mjs'
import { emailLoginReady } from './emailauth.mjs'
import { isMainnet, chainId, MAINNET_CAPS } from './network.mjs'

const CATEGORIES = ['Driving data','Speech & language','Everyday life','Craft & skills','Technology','Robotics','Human behavior','Professional insight']
const SCOPES = ['ownership','research','commercial','evaluation']
export function assetView(asset, address) {
  const data = safeJSON(asset.data), currency = currencyOfData(data)
  return { ...data, id: asset.id, sourceAddress: asset.creator, ownerAddress: asset.owner, isOwn: asset.creator === address,
    ownsRights: asset.owner === address, paused: !!asset.paused, price: displayOf(asset.price_units, currency), currency, contentReference: asset.content_cid,
    contentStorage: 'Encrypted IPFS', onServer: true, chainAddress: asset.chain_address || null, createdAt: new Date(asset.created_at).toISOString() }
}
export function taskView(task, address) {
  const data = safeJSON(task.data), currency = currencyOfData(data)
  return { ...data, syntheticExample: !!data.synthetic, id: task.id, ownerAddress: task.owner, isOwn: task.owner === address, claimed: 0,
    slots: task.slots, reward: displayOf(task.reward_units, currency), currency, closed: task.status === 'closed', status: task.status,
    fundingSignature: task.funding_signature, pendingOperation: task.pending_op, chainRequest: task.chain_request || null, onServer: true, createdAt: new Date(task.created_at).toISOString() }
}
export const applicationView = (app) => ({ id: app.id, requestId: app.task_id, contributor: app.contributor, status: app.status, note: app.note, revision: app.revision,
  files: safeJSON(app.files, []), sample: !!app.sample, feedback: app.feedback, receipt: safeJSON(app.receipt, null), date: new Date(app.created_at).toISOString(),
  submittedAt: app.submitted_at ? new Date(app.submitted_at).toISOString() : undefined, reviewedAt: app.reviewed_at ? new Date(app.reviewed_at).toISOString() : undefined })

export function config(env) {
  return { network: chainId(env), mainnet: isMainnet(env), name: 'Experloom', token: { name: 'Lived', symbol: 'LIVD', decimals: 6, standard: 'SPL Token', mint: env.LIVD_MINT || null },
    treasury: env.TREASURY_ADDRESS || null, escrow: env.ESCROW_ADDRESS || null, storage: env.PINATA_JWT ? 'encrypted-ipfs' : 'awaiting-ipfs-configuration',
    paymentsReady: env.DEPLOYMENT_READY === 'true' && !!env.SOLANA_PAYER_SEED && (onChain(env) || !!(env.LIVD_MINT && env.SOLANA_ESCROW_SEED)), freeTestTokens: isMainnet(env) ? 0 : 1000,
    caps: isMainnet(env) ? MAINNET_CAPS : null,
    escrowModel: onChain(env) ? 'onchain-program' : 'backend-managed', registryModel: onChain(env) ? 'onchain-program' : 'backend-with-onchain-memo',
    program: onChain(env) ? { id: env.EXPERLOOM_PROGRAM_ID, feeBps: Number(env.EXPERLOOM_FEE_BPS || 1000), minMarginBps: Number(env.EXPERLOOM_MIN_MARGIN_BPS || 2000) } : null,
    currencies: onChain(env) ? {
      task: configuredCurrencies(env), experience: EXPERIENCE_CURRENCY, comingSoon: ['LIVD'],
      mints: { SOL: 'native', USDC: env.USDC_MINT || null, USDT: env.USDT_MINT || null },
      minimum: { solReward: 0.001, solPrice: 0.01 }, feesSponsored: true,
    } : { task: ['LIVD'], experience: 'LIVD', comingSoon: [], mints: { LIVD: env.LIVD_MINT || null } },
    emailLogin: emailLoginReady(env), maxFiles: 5, maxFileMB: 25, maxContributionMB: 50, version: onChain(env) ? (isMainnet(env) ? '0.9.0-mainnet-beta' : '0.9.0-devnet') : '0.6.0-devnet' }
}
export async function snapshot(env, user) {
  const address = user?.address || ''
  const [allAssets, allTasks, applications, receipts, ops, linkedRights] = await Promise.all([
    rows(env.DB, 'SELECT * FROM assets ORDER BY created_at DESC LIMIT 500'),
    rows(env.DB, "SELECT * FROM tasks WHERE status<>'draft' OR owner=? ORDER BY created_at DESC LIMIT 500", address),
    address ? rows(env.DB, 'SELECT a.* FROM applications a JOIN tasks t ON t.id=a.task_id WHERE a.contributor=? OR t.owner=? ORDER BY a.created_at DESC LIMIT 500', address, address) : [],
    address ? rows(env.DB, "SELECT * FROM receipts WHERE buyer=? OR EXISTS(SELECT 1 FROM json_each(receipts.data,'$.recipients') r WHERE json_extract(r.value,'$.address')=?) ORDER BY created_at DESC LIMIT 200", address, address) : [],
    address ? rows(env.DB, 'SELECT * FROM operations WHERE actor=? ORDER BY created_at DESC LIMIT 100', address) : [],
    address ? rows(env.DB, 'SELECT * FROM rights WHERE holder=? ORDER BY created_at DESC LIMIT 300', address) : [],
  ])
  let tokenBalance = 0, balanceError = null, balances = {}
  if (address && onChain(env)) {
    try {
      const codes = ['SOL', ...configuredCurrencies(env).filter((c) => c !== 'SOL')]
      const values = await Promise.all(codes.map((c) => balanceOf(env, address, c)))
      balances = Object.fromEntries(codes.map((c, i) => [c, displayOf(values[i], c)]))
      tokenBalance = balances.SOL
    } catch { balanceError = 'The network balance is temporarily unavailable. Payments are checked again before signing.' }
  } else if (address && env.LIVD_MINT) {
    try { tokenBalance = displayUnits(await balance(env, address)); balances = { LIVD: tokenBalance } } catch { balanceError = 'The network balance is temporarily unavailable. Payments are checked again before signing.' }
  }
  const experiences = allAssets.map(asset => assetView(asset, address))
  const requests = allTasks.map(task => taskView(task, address))
  const funding = Object.fromEntries(allTasks.map(task => { const c = currencyOfData(safeJSON(task.data)); return [task.id, { currency: c, remaining: displayOf(task.remaining_units, c), paid: displayOf(task.paid_units, c), accepted: task.accepted, refunded: displayOf(task.refunded_units, c), funded: task.status === 'open', signature: task.funding_signature }] }))
  const purchases = receipts.filter(r => r.kind === 'purchase' && r.buyer === address).map(r => safeJSON(r.data))
  const profile = user ? safeJSON(user.profile) : { name: 'Guest', organization: '', bio: '', interests: [] }
  const notifications = [
    ...receipts.map(receipt => {
      return { id: receipt.id, title: receipt.buyer === address ? 'Payment finalized' : 'Payment received',
        message: 'Your verified transaction is saved in your workspace.', date: receipt.created_at, path: '/workspace/ownership' }
    }),
    ...applications.filter(app => ['Submitted','Changes requested','Rejected'].includes(app.status)).map(app => {
      const owner = allTasks.find(task => task.id === app.task_id)?.owner
      const isReviewer = owner === address
      if (isReviewer && app.status !== 'Submitted' || !isReviewer && app.status === 'Submitted') return null
      return { id: app.id + ':' + app.status + ':' + app.revision, title: isReviewer ? 'New contribution to review' : app.status === 'Rejected' ? 'Your contribution was not accepted' : 'Changes requested for your contribution',
        message: isReviewer ? 'Open the submission to review its context and source files.' : app.feedback,
        date: (app.status === 'Submitted' ? app.submitted_at : app.reviewed_at) || app.created_at,
        path: isReviewer ? '/companies?review=' + app.id + '#company-console' : '/requests?brief=' + app.task_id }
    }).filter(Boolean),
  ].sort((a,b) => b.date-a.date).slice(0,30).map(item => ({ ...item, read: item.date <= (profile.notificationsReadAt || 0) }))
  return { config: config(env), experiences, requests, balanceError, state: {
    version: 2, network: chainId(env), profile, address, accountKind: user?.kind || null,
    wallet: { connected: !!user, kind: user?.kind || null, address, balance: tokenBalance, balances, earnings: user ? displayUnits(user.earned_units) : 0,
      earningsBy: user ? Object.fromEntries(Object.entries(safeJSON(user.earnings || '{}')).filter(([c]) => CURRENCIES[c]).map(([c, v]) => [c, displayOf(BigInt(v), c)])) : {} },
    companyWallet: { balance: tokenBalance, balances }, listings: experiences.filter(e => e.isOwn || e.ownsRights),
    requests: requests.filter(r => r.isOwn), applications: applications.map(applicationView),
    taskFunding: funding, purchases, knowledgeOwners: Object.fromEntries(allAssets.map(a => [a.id, a.owner])),
    assetTransfers: receipts.filter(r => r.kind === 'transfer-rights').map(r => safeJSON(r.data)), rights: linkedRights,
    operations: ops.map(publicOperation), transactions: receipts.map(r => {
      const data = safeJSON(r.data)
      const incoming = (data.recipients || []).filter(recipient => recipient.address === address).reduce((total, recipient) => total + BigInt(recipient.units), 0n)
      const outgoing = data.sender === address ? BigInt(data.totalUnits || '0') : 0n
      const c = data.currency || 'LIVD'
      return { id: r.id, type: r.kind, label: r.kind, amount: Number(incoming - outgoing) / 10 ** CURRENCIES[c].decimals, currency: c, date: data.date, signature: data.signature, receipt: data }
    }),
    notifications,
  } }
}

export async function createAsset(env, user, body) {
  await rateLimit(env.DB, 'listings:' + user.address, 12, 86400_000)
  if (!body.rightsConfirmed || !body.consentConfirmed) fail(400, 'Confirm that you have the rights and consent to publish.')
  const assetId = /^[a-z][a-zA-Z0-9-]{3,75}$/.test(body.id || '') ? body.id : id('exp-')
  const existing = await row(env.DB, 'SELECT * FROM assets WHERE id=?', assetId)
  if (existing) { if (existing.creator !== user.address) fail(409, 'This contribution identifier is already in use.'); return assetView(existing, user.address) }
  const title = cleanText(body.title, 'Title', 5, 120), description = cleanText(body.description, 'Description', 30, 4000)
  const context = cleanText(body.context, 'Context', 10, 6000), action = cleanText(body.action, 'Action', 10, 6000)
  const outcome = cleanText(body.outcome, 'Outcome', 10, 6000), reflection = cleanText(body.reflection, 'Reflection', 10, 6000)
  // On-chain build: experiences are priced in SOL. Legacy build: LIVD.
  const currency = onChain(env) ? EXPERIENCE_CURRENCY : 'LIVD'
  const units = onChain(env) ? unitsOf(body.price, currency) : tokenUnits(body.price)
  if (!onChain(env) && units > tokenUnits(10000)) fail(400, 'Choose a base price up to 10,000 LIVD.')
  if (isMainnet(env) && units > unitsOf(MAINNET_CAPS.experiencePriceSOL, 'SOL')) fail(400, `During the mainnet beta, prices are limited to ${MAINNET_CAPS.experiencePriceSOL} SOL.`)
  if (MIN_UNITS[currency] && units < MIN_UNITS[currency].price) fail(400, `Choose a base price of at least ${displayOf(MIN_UNITS[currency].price, currency)} ${currency}.`)
  if (!CATEGORIES.includes(body.category)) fail(400, 'Choose an available category.')
  const allowedLicenses = Array.isArray(body.allowedLicenses) ? [...new Set(body.allowedLicenses)].filter(v => SCOPES.includes(v)) : []
  if (!allowedLicenses.length) fail(400, 'Choose at least one license.')
  const usageRestrictions = ['Use only within the purchased license.', ...(Array.isArray(body.usageRestrictions) ? body.usageRestrictions.slice(0,10).map(value => cleanText(value, 'Usage restriction', 3, 500)) : [])]
  const files = await validateFiles(env, user, body.files || [])
  const original = { schema: 'experloom.experience.v1', title, context, action, outcome, reflection,
    sourceText: typeof body.sample?.sourceText === 'string' ? body.sample.sourceText.slice(0, 50_000) : '', contributor: user.address,
    files: files.map(({ id, name, sha256, cid, size }) => ({ id, name, sha256, cid, size })), declaredRights: allowedLicenses, usageRestrictions, synthetic: !!body.synthetic }
  // Every listing includes an actual encrypted source package, even if the human
  // contributed only text. CID refers to pinned bytes, never a fabricated reference.
  const manifest = await storeEncryptedFile(env, user, new TextEncoder().encode(JSON.stringify(original, null, 2)), assetId + '-experience.json', 'application/json', 'experience-manifest')
  const profile = safeJSON(user.profile)
  const data = { id: assetId, title, description, subtitle: description.slice(0, 90), category: body.category,
    image: /^\/media\/[a-zA-Z0-9._/-]+$/.test(body.image || '') ? body.image : '/media/city.webp', contributor: profile.name || 'Contributor', role: 'Experience contributor',
    location: isMainnet(env) ? 'Experloom marketplace' : 'Shared devnet marketplace', color: '#d3b794', modalities: Array.isArray(body.modalities) ? body.modalities.filter(v => ['Text','Video','Audio','Images','Sensor data'].includes(v)) : ['Text'],
    price: displayOf(units, currency), currency, episodes: 1, duration: '1 documented episode', size: `${Math.ceil((files.reduce((n,f) => n + f.size, 0) + manifest.size) / 1024)} KB`,
    quality: body.synthetic ? 'Synthetic sample data' : 'Contributor supplied', synthetic: !!body.synthetic,
    tags: Array.isArray(body.tags) ? body.tags.filter(v => typeof v === 'string').map(v => v.slice(0, 60)).slice(0, 6) : [],
    contents: [...files.map(f => f.name), manifest.name], context, action, outcome, reflection,
    sample: { situation: context.slice(0, 300), action: action.slice(0, 300), outcome: outcome.slice(0, 300), perspective: reflection.slice(0, 300) },
    files: [...files, manifest], allowedLicenses, rightsConfirmed: true, consentConfirmed: true,
    fingerprint: await digest(JSON.stringify(original)), language: String(body.language || 'English').slice(0, 40), usageRestrictions }
  const batch = [sql(env.DB, 'INSERT INTO assets(id,creator,owner,data,price_units,content_cid,created_at) VALUES(?,?,?,?,?,?,?)', assetId, user.address, user.address, JSON.stringify(data), String(units), manifest.cid, now())]
  for (const file of [...files, manifest]) batch.push(sql(env.DB, 'UPDATE files SET asset_id=? WHERE id=? AND owner=? AND asset_id IS NULL AND application_id IS NULL', assetId, file.id, user.address))
  await env.DB.batch(batch)
  let created = await row(env.DB, 'SELECT * FROM assets WHERE id=?', assetId)
  // Register on-chain right away; if the RPC is slow this is retried lazily at first purchase.
  // Mainnet: register lazily at first purchase so listing spam cannot drain the sponsor wallet.
  if (onChain(env) && !isMainnet(env)) {
    try { await ensureRegistered(env, created); created = await row(env.DB, 'SELECT * FROM assets WHERE id=?', assetId) } catch (error) { console.warn('on-chain registration deferred', assetId, String(error?.message || error).slice(0, 200)) }
  }
  return assetView(created, user.address)
}

export async function updateAsset(env, user, assetId, body) {
  const asset = await row(env.DB, 'SELECT * FROM assets WHERE id=? AND owner=?', assetId, user.address)
  if (!asset) fail(404, 'This asset does not belong to your account.')
  if (await row(env.DB, 'SELECT asset_id FROM asset_locks WHERE asset_id=?', assetId)) fail(409, 'Finish the pending transaction before changing this listing.')
  const data = safeJSON(asset.data)
  if (body.title !== undefined) data.title = cleanText(body.title, 'Title', 5, 120)
  if (body.description !== undefined) data.description = cleanText(body.description, 'Description', 30, 4000)
  const assetCurrency = currencyOfData(data)
  const price = body.price === undefined ? asset.price_units : String(assetCurrency === 'LIVD' ? tokenUnits(body.price) : unitsOf(body.price, assetCurrency))
  // On-chain terms can only be changed by the owner's own wallet signature; this API cannot sign for them.
  if (onChain(env) && asset.chain_address && price !== asset.price_units) fail(409, 'This listing is registered on-chain. Its price is fixed by the on-chain record.')
  if (assetCurrency === 'LIVD' && BigInt(price) > tokenUnits(10000)) fail(400, 'Choose a base price up to 10,000 LIVD.')
  const result = await run(env.DB, 'UPDATE assets SET data=?,price_units=?,paused=? WHERE id=? AND owner=? AND NOT EXISTS(SELECT 1 FROM asset_locks WHERE asset_id=?)', JSON.stringify(data), price, body.paused === undefined ? asset.paused : Number(!!body.paused), assetId, user.address, assetId)
  if (!result.meta.changes) fail(409, 'The listing changed during this update. Refresh and try again.')
  return { updated: true }
}

export async function createTask(env, user, body) {
  await rateLimit(env.DB, 'tasks:' + user.address, 20, 86400_000)
  const taskId = /^req-[a-zA-Z0-9-]{1,70}$/.test(body.id || '') ? body.id : id('req-')
  const existing = await row(env.DB, 'SELECT * FROM tasks WHERE id=?', taskId)
  if (existing) { if (existing.owner !== user.address) fail(409, 'This task identifier is in use.'); return taskView(existing, user.address) }
  const title = cleanText(body.title, 'Title', 8, 120), team = cleanText(body.team, 'Team', 1, 100), description = cleanText(body.description, 'Description', 40, 4000)
  if (!CATEGORIES.includes(body.category) || !['research','commercial','evaluation'].includes(body.scope)) fail(400, 'Choose an available category and data-use license.')
  // On-chain build: the company chooses USDC, USDT or SOL. LIVD is "coming soon".
  const currency = onChain(env) ? (body.currency || 'USDC') : 'LIVD'
  if (onChain(env) && !configuredCurrencies(env).includes(currency)) fail(400, currency === 'LIVD' ? 'LIVD payments are coming soon. Choose USDC, USDT or SOL.' : 'Choose USDC, USDT or SOL.')
  const reward = onChain(env) ? unitsOf(body.reward, currency) : tokenUnits(body.reward), slots = Number(body.slots)
  if ((!onChain(env) && reward > tokenUnits(10000)) || !Number.isInteger(slots) || slots < 1 || slots > 10000) fail(400, 'Check the reward and number of places.')
  if (isMainnet(env)) {
    const cap = MAINNET_CAPS.taskBudget[currency]
    if (!cap || reward * BigInt(slots) * 12n / 10n > unitsOf(cap, currency)) fail(400, `During the mainnet beta, a task budget is limited to ${cap} ${currency}.`)
  }
  if (MIN_UNITS[currency] && reward < MIN_UNITS[currency].reward) fail(400, `Choose a reward of at least ${displayOf(MIN_UNITS[currency].reward, currency)} ${currency}.`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.deadline || '') || !Number.isFinite(Date.parse(body.deadline + 'T23:59:59Z')) || Date.parse(body.deadline + 'T23:59:59Z') < now()) fail(400, 'Choose today or a future deadline.')
  const requirements = Array.isArray(body.requirements) ? body.requirements.map(v => cleanText(v, 'Requirement', 3, 500)).slice(0, 12) : []
  if (!requirements.length) fail(400, 'Add acceptance criteria before funding this task.')
  const data = { title, team, description, category: body.category, purpose: cleanText(body.purpose || description, 'Purpose', 1, 1000), requirements,
    reward: displayOf(reward, currency), currency, slots, scope: body.scope, deadline: body.deadline, duration: cleanText(body.duration || 'About 15 minutes', 'Duration', 1, 100),
    reviewDays: Math.min(30, Math.max(1, Number(body.reviewDays) || 3)), modality: cleanText(body.modality || 'Text + examples', 'Format', 1, 100),
    image: /^\/media\/[a-zA-Z0-9._/-]+$/.test(body.image || '') ? body.image : '/media/city.webp', synthetic: !!body.synthetic }
  await run(env.DB, 'INSERT INTO tasks(id,owner,data,reward_units,slots,created_at) VALUES(?,?,?,?,?,?)', taskId, user.address, JSON.stringify(data), Number(reward), slots, now())
  return taskView(await row(env.DB, 'SELECT * FROM tasks WHERE id=?', taskId), user.address)
}

export async function applyToTask(env, user, taskId, body) {
  const task = await row(env.DB, 'SELECT * FROM tasks WHERE id=?', taskId)
  if (!task) fail(404, 'Task not found.')
  const data = safeJSON(task.data), expired = Date.parse(data.deadline + 'T23:59:59Z') < now()
  const ownApplication = await row(env.DB, 'SELECT * FROM applications WHERE task_id=? AND contributor=?', taskId, user.address)
  if (body.action === 'join') {
    if (!body.accepted) fail(400, 'Accept the brief and permitted use first.')
    if (task.owner === user.address) fail(400, 'Use a different contributor account to join your company task.')
    if (task.status !== 'open' || expired || task.remaining_units < task.reward_units || task.accepted >= task.slots) fail(409, 'This task is not accepting new contributions.')
    if (ownApplication && ownApplication.status !== 'Withdrawn') return applicationView(ownApplication)
    await rateLimit(env.DB, 'applications:' + user.address, 40, 86400_000)
    await run(env.DB, "INSERT INTO applications(id,task_id,contributor,status,created_at) VALUES(?,?,?,'Interested',?) ON CONFLICT(task_id,contributor) DO UPDATE SET status='Interested',feedback='' WHERE applications.status='Withdrawn'", id('app-'), taskId, user.address, now())
  } else if (body.action === 'submit') {
    if (!ownApplication || !['Interested','Changes requested'].includes(ownApplication.status)) fail(409, 'Join the task before submitting, or wait for the company review.')
    if (!body.accepted || task.status !== 'open' || expired) fail(400, 'Confirm your rights and submit before the task closes.')
    if (task.pending_op) fail(409, 'A task payment is being finalized. Please retry shortly.')
    const note = cleanText(body.note, 'Experience context', 40, 12000)
    const files = (await validateFiles(env, user, body.files || [], { applicationId: ownApplication.id })).filter(file => file.purpose !== 'submission-manifest')
    const packageData = { schema: 'experloom.task-submission.v1', taskId, applicationId: ownApplication.id, contributor: user.address, note, synthetic: !!body.sample, permittedUse: data.scope, createdAt: new Date().toISOString(), files: files.map(({ id, name, size, sha256, cid }) => ({ id, name, size, sha256, cid })) }
    const manifest = await storeEncryptedFile(env, user, new TextEncoder().encode(JSON.stringify(packageData, null, 2)), ownApplication.id + '-submission.json', 'application/json', 'submission-manifest')
    files.push(manifest)
    const batch = [sql(env.DB, "UPDATE applications SET status='Submitted',note=?,files=?,sample=?,submitted_at=?,revision=revision+1 WHERE id=? AND status IN ('Interested','Changes requested') AND NOT EXISTS(SELECT 1 FROM tasks WHERE id=? AND pending_op IS NOT NULL)", note, JSON.stringify(files), Number(!!body.sample), now(), ownApplication.id, task.id)]
    for (const file of files) batch.push(sql(env.DB, 'UPDATE files SET application_id=? WHERE id=? AND owner=? AND asset_id IS NULL', ownApplication.id, file.id, user.address))
    const result = await env.DB.batch(batch)
    if (!result[0].meta.changes) fail(409, 'The contribution or task changed. Refresh before submitting again.')
  } else if (body.action === 'withdraw') {
    if (!ownApplication || !['Interested','Submitted','Changes requested'].includes(ownApplication.status)) fail(409, 'This contribution can no longer be withdrawn.')
    if (task.pending_op) fail(409, 'A payment is being finalized. Please wait for it to finish.')
    await run(env.DB, "UPDATE applications SET status='Withdrawn' WHERE id=? AND status IN ('Interested','Submitted','Changes requested') AND NOT EXISTS(SELECT 1 FROM tasks WHERE id=? AND pending_op IS NOT NULL)", ownApplication.id, taskId)
  } else fail(400, 'Unknown contribution action.')
  return applicationView(await row(env.DB, 'SELECT * FROM applications WHERE task_id=? AND contributor=?', taskId, user.address))
}
export async function reviewApplication(env, user, applicationId, body) {
  const application = await row(env.DB, 'SELECT a.* FROM applications a JOIN tasks t ON t.id=a.task_id WHERE a.id=? AND t.owner=?', applicationId, user.address)
  if (!application) fail(404, 'You cannot review this contribution.')
  if (application.status !== 'Submitted') fail(409, 'This contribution is not awaiting review.')
  if (!['revise','reject'].includes(body.decision)) fail(400, 'Use the payment flow to accept and pay a contribution.')
  const feedback = cleanText(body.feedback, 'Feedback', 10, 3000)
  const result = await run(env.DB, "UPDATE applications SET status=?,feedback=?,reviewed_at=? WHERE id=? AND status='Submitted' AND NOT EXISTS(SELECT 1 FROM tasks WHERE id=? AND pending_op IS NOT NULL)", body.decision === 'revise' ? 'Changes requested' : 'Rejected', feedback, now(), applicationId, application.task_id)
  if (!result.meta.changes) fail(409, 'Another review or payment is already in progress.')
  return { reviewed: true }
}
