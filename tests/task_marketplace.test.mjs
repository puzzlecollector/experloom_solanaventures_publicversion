import test from 'node:test'
import assert from 'node:assert/strict'
import { applyTaskCommand, availability, fundingFor, validateTask } from '../src/marketplace/model.js'

const now = '2026-12-07T03:00:00.000Z'
const seed = { id: 'example', title: 'A useful household demonstration', team: 'Example buyer', description: 'Show a safe household task and explain the decision that changed the outcome.', reward: 12, slots: 5, claimed: 0, deadline: '2026-12-31', requirements: ['Show the task and the result'], scope: 'research' }
const initial = () => ({ requests: [], applications: [], notifications: [], transactions: [], taskFunding: {}, companyWallet: { balance: 1000 }, profile: { name: 'Example contributor' }, wallet: { connected: false, balance: 500, earnings: 0 } })
let sequence = 0
const act = (state, type, payload = {}, date = now) => applyTaskCommand(state, { type, payload, date, id: 'receipt-' + ++sequence }, [seed])
const ok = (state, type, payload, date) => { const result = act(state, type, payload, date); assert.equal(result.error, undefined); return result.state }
const join = (state, requestId = seed.id) => ok(state, 'TASK_JOIN', { requestId, accepted: true })
const submit = (state, requestId = seed.id) => ok(state, 'TASK_SUBMIT', { requestId, note: 'An original description of the situation, action, and result that is long enough to review.', files: [], accepted: true })
const accept = (state, requestId = seed.id) => ok(state, 'TASK_REVIEW', { requestId, decision: 'accept', checked: true })
const own = (state, overrides = {}) => ok(state, 'TASK_CREATE', { task: { ...seed, id: 'own', ...overrides } })

test('publishing reserves the full budget in the company account', () => {
  const state = own(initial())
  assert.equal(state.companyWallet.balance, 940)
  assert.equal(state.taskFunding.own.remaining, 60)
  assert.equal(state.wallet.earnings, 0)
  assert.equal(availability(state, state.requests[0], Date.parse(now)), 'Open')
})
test('a task cannot be published beyond the available balance', () => {
  const before = initial()
  const result = act(before, 'TASK_CREATE', { task: { ...seed, id: 'own', reward: 1000, slots: 2 } })
  assert.ok(result.error); assert.equal(result.state, before)
})
test('a new request must contain actual title, context, criteria and valid amounts', () => {
  for (const form of [{}, { ...seed, reward: NaN }, { ...seed, reward: Infinity }, { ...seed, reward: -2 }, { ...seed, reward: 0 }, { ...seed, reward: 1.001 }, { ...seed, slots: 1.5 }, { ...seed, requirements: [] }, { ...seed, scope: 'ownership' }])
    assert.ok(Object.keys(validateTask(form, Date.parse(now))).length)
})
test('joining requires consent and does not pay or reserve a slot', () => {
  const state = initial()
  assert.ok(act(state, 'TASK_JOIN', { requestId: seed.id, accepted: false }).error)
  const joined = join(state)
  assert.equal(joined.wallet.earnings, 0)
  assert.equal(fundingFor(joined, seed).remaining, 60)
  assert.ok(act(joined, 'TASK_JOIN', { requestId: seed.id, accepted: true }).error)
})
test('submission requires participation, context, rights and valid file metadata', () => {
  const payload = { requestId: seed.id, note: 'A sufficiently long description of the experience to be reviewed.', files: [], accepted: true }
  assert.ok(act(initial(), 'TASK_SUBMIT', payload).error)
  for (const change of [{ note: 'short' }, { accepted: false }, { files: [null] }, { files: [{ id: 'f', size: -1 }] }]) {
    // Invalid data must fail without side effects, including malformed files.
    const result = act(join(initial()), 'TASK_SUBMIT', { ...payload, ...change })
    assert.ok(result.error)
  }
})
test('acceptance conserves the funded budget and credits exactly one reward', () => {
  let state = own(initial())
  state = accept(submit(join(state, 'own'), 'own'), 'own')
  assert.equal(state.companyWallet.balance, 940)
  assert.equal(state.taskFunding.own.remaining, 48)
  assert.equal(state.wallet.earnings, 12)
  assert.equal(state.companyWallet.balance + state.taskFunding.own.remaining + state.wallet.earnings, 1000)
  assert.equal(state.transactions.length, 1)
  assert.equal(state.applications[0].receipt.demo, true)
  assert.equal(state.applications[0].receipt.currency, 'LIVD')
})
test('double-clicks, replayed approval, and paid withdrawal cannot duplicate earnings', () => {
  const state = accept(submit(join(initial())))
  for (const [type, payload] of [['TASK_REVIEW', { requestId: seed.id, decision: 'accept', checked: true }], ['TASK_WITHDRAW', { requestId: seed.id }], ['TASK_JOIN', { requestId: seed.id, accepted: true }]]) {
    const result = act(state, type, payload)
    assert.ok(result.error); assert.equal(result.state, state)
  }
})
test('changes requested preserve budget and support one subsequent paid resubmission', () => {
  let state = submit(join(initial()))
  state = ok(state, 'TASK_REVIEW', { requestId: seed.id, decision: 'revise', feedback: 'Please include the outcome and the missing context.' })
  assert.equal(state.wallet.earnings, 0)
  assert.equal(fundingFor(state, seed).remaining, 60)
  state = accept(submit(state))
  assert.equal(state.applications[0].revision, 2)
  assert.equal(state.wallet.earnings, 12)
})
test('rejection requires feedback and releases no payment', () => {
  const pending = submit(join(initial()))
  assert.ok(act(pending, 'TASK_REVIEW', { requestId: seed.id, decision: 'reject', feedback: '' }).error)
  const state = ok(pending, 'TASK_REVIEW', { requestId: seed.id, decision: 'reject', feedback: 'The submission does not demonstrate the requested task.' })
  assert.equal(state.wallet.earnings, 0)
  assert.equal(fundingFor(state, seed).remaining, 60)
  assert.ok(act(state, 'TASK_REVIEW', { requestId: seed.id, decision: 'accept', checked: true }).error)
})
test('closing returns only unspent funds and reopening reserves them again', () => {
  let state = accept(submit(join(own(initial()), 'own'), 'own'), 'own')
  state = ok(state, 'TASK_TOGGLE', { requestId: 'own' })
  assert.equal(state.companyWallet.balance, 988)
  assert.equal(state.taskFunding.own.remaining, 0)
  assert.equal(state.wallet.earnings, 12)
  assert.equal(state.requests[0].closed, true)
  state = ok(state, 'TASK_TOGGLE', { requestId: 'own' })
  assert.equal(state.companyWallet.balance, 940)
  assert.equal(state.taskFunding.own.remaining, 48)
})
test('pending reviews and correction requests block a budget refund', () => {
  const pending = submit(join(own(initial()), 'own'), 'own')
  assert.ok(act(pending, 'TASK_TOGGLE', { requestId: 'own' }).error)
  const changes = ok(pending, 'TASK_REVIEW', { requestId: 'own', decision: 'revise', feedback: 'Please add the missing outcome.' })
  assert.ok(act(changes, 'TASK_TOGGLE', { requestId: 'own' }).error)
})
test('a deadline prevents new joins and submissions but preserves pending review', () => {
  const after = '2027-01-02T00:00:00.000Z'
  assert.ok(act(initial(), 'TASK_JOIN', { requestId: seed.id, accepted: true }, after).error)
  const pending = submit(join(initial()))
  const result = act(pending, 'TASK_REVIEW', { requestId: seed.id, decision: 'accept', checked: true }, after)
  assert.equal(result.error, undefined)
  assert.equal(result.state.wallet.earnings, 12)
})
test('a full or unfunded task cannot pay another reward', () => {
  const pending = submit(join(initial()))
  pending.taskFunding[seed.id] = { remaining: 0, paid: 60, accepted: 5, refunded: 0, funded: true }
  assert.ok(act(pending, 'TASK_REVIEW', { requestId: seed.id, decision: 'accept', checked: true }).error)
  assert.equal(availability(pending, seed, Date.parse(now)), 'Filled')
})
test('decimal rewards are conserved without accumulating floating point drift', () => {
  let state = own(initial(), { reward: 12.35, slots: 3 })
  state = accept(submit(join(state, 'own'), 'own'), 'own')
  assert.equal(state.companyWallet.balance, 962.95)
  assert.equal(state.taskFunding.own.remaining, 24.7)
  assert.equal(state.wallet.earnings, 12.35)
  state = ok(state, 'TASK_TOGGLE', { requestId: 'own' })
  assert.equal(state.companyWallet.balance, 987.65)
})
test('unknown or malformed actions cannot move balances', () => {
  assert.ok(act(initial(), 'TASK_COMPANY_CREDIT', { amount: NaN }).error)
  assert.ok(act(initial(), 'TASK_COMPANY_CREDIT', { amount: -100 }).error)
  assert.ok(act(initial(), 'TASK_REVIEW', { requestId: 'missing', decision: 'accept', checked: true }).error)
  assert.equal(applyTaskCommand(initial(), { type: 'UNRELATED' }, [seed]), null)
})
