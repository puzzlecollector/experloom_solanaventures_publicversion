// Browser-local marketplace state. No wallet signatures or network payments.
// Amounts use two decimal places in this UI; the on-chain adapter must use token units.
export const roundLIVD = (value) => Math.round((value + Number.EPSILON) * 100) / 100
export const taskStatus = (application) =>
  application?.status === 'Submitted locally' ? 'Submitted' : application?.status || 'Not joined'

const taskExtras = {
  'req-road': {
    duration: '5–10 minutes',
    equipment: 'Existing dashcam footage',
    purpose: 'Improve perception in rain and low contrast.',
    scope: 'commercial',
  },
  'req-voice': {
    duration: '5 minutes',
    equipment: 'Phone microphone',
    purpose: 'Evaluate natural speech and regional pronunciation.',
    scope: 'evaluation',
  },
  'req-wearable': {
    duration: '10 minutes',
    equipment: 'Phone or smart glasses',
    purpose: 'Teach visual assistants to connect a goal, action, and result.',
    scope: 'commercial',
  },
  'req-expert': {
    duration: '20–30 minutes',
    equipment: 'Your professional knowledge',
    purpose: 'Evaluate specialist reasoning using original teaching cases.',
    scope: 'evaluation',
  },
  'req-1': {
    duration: '15 minutes',
    equipment: 'Screen recorder',
    purpose: 'Understand where people get stuck using unfamiliar software.',
    scope: 'research',
  },
  'req-2': {
    duration: '10 minutes',
    equipment: 'Phone camera',
    purpose: 'Learn the small corrections behind everyday physical tasks.',
    scope: 'commercial',
  },
  'req-3': {
    duration: '10 minutes',
    equipment: 'Phone or written account',
    purpose: 'Understand the preferences behind everyday choices.',
    scope: 'research',
  },
}

export function taskDetails(item) {
  return {
    duration: 'About 15 minutes',
    equipment: 'See the task requirements',
    purpose: item.description,
    scope: 'research',
    reviewDays: 3,
    ...taskExtras[item.id],
    ...item,
  }
}

export function fundingFor(state, item) {
  return (
    state.taskFunding?.[item.id] || {
      remaining: item.isOwn ? 0 : roundLIVD(Math.max(0, item.slots - item.claimed) * item.reward),
      paid: 0,
      accepted: 0,
      refunded: 0,
      funded: !item.isOwn,
    }
  )
}

export function availability(state, item, now = Date.now()) {
  if (item.previewOnly) return 'Service connecting'
  if (item.onServer && item.status === 'draft') return 'Needs funding'
  const funds = fundingFor(state, item)
  if (item.closed) return 'Closed'
  if (new Date(item.deadline + 'T23:59:59').getTime() < now) return 'Deadline passed'
  if (!funds.funded) return 'Needs funding'
  if (funds.remaining < item.reward || item.claimed + funds.accepted >= item.slots) return 'Filled'
  return 'Open'
}

export function validateTask(form, now = Date.now()) {
  const errors = {}
  if ((form.title || '').trim().length < 8)
    errors.title = 'Use at least 8 characters to describe your request.'
  if (!form.team?.trim()) errors.team = 'Add a team or project name.'
  if ((form.description || '').trim().length < 40)
    errors.description = 'Describe the experience you need in at least 40 characters.'
  // USDC/USDT: 1–100,000 with 2 decimals. SOL: 0.001–1,000 with 4 decimals.
  const sol = form.currency === 'SOL'
  const [minR, maxR, scale] = sol ? [0.001, 1000, 10000] : [1, 100000, 100]
  if (
    !Number.isFinite(Number(form.reward)) ||
    Number(form.reward) < minR ||
    Number(form.reward) > maxR ||
    Math.abs(Number(form.reward) * scale - Math.round(Number(form.reward) * scale)) > 0.0001
  )
    errors.reward = sol
      ? 'Enter 0.001–1,000 SOL, with at most four decimal places.'
      : 'Enter 1–100,000, with at most two decimal places.'
  if (!Number.isInteger(Number(form.slots)) || Number(form.slots) < 1 || Number(form.slots) > 10000)
    errors.slots = 'Choose 1–10,000 places.'
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(form.deadline || '') ||
    !Number.isFinite(new Date(form.deadline + 'T23:59:59').getTime()) ||
    new Date(form.deadline + 'T23:59:59').getTime() < now
  )
    errors.deadline = 'Choose today or a future date.'
  if (!form.requirements?.length) errors.requirements = 'Add at least one requirement.'
  if (!['commercial', 'research', 'evaluation'].includes(form.scope))
    errors.scope = 'Choose how the data may be used.'
  return errors
}

// Pure, independently tested transitions. All acceptance and refund paths are
// idempotent and validate balances again here, not only in form controls.
export function applyTaskCommand(state, action, seeds) {
  const { type, payload = {}, id, date } = action
  if (!type.startsWith('TASK_')) return null
  const fail = (error) => ({ state, error })
  const done = (next) => ({ state: next })
  const items = [...state.requests, ...seeds]
  const task = items.find((item) => item.id === payload.requestId)
  const application = state.applications.find((item) => item.requestId === payload.requestId)
  const status = taskStatus(application)
  const company = state.companyWallet || { balance: 1000 }
  const notice = (title, message) => [
    { id: id + '-notice', title, message, read: false },
    ...state.notifications,
  ]
  const updateApplication = (next) => [
    ...state.applications.filter((item) => item.requestId !== payload.requestId),
    next,
  ]
  const now = date ? new Date(date).getTime() : Date.now()

  if (type === 'TASK_COMPANY_CREDIT') {
    const amount = payload.amount
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000)
      return fail('Enter a valid demo credit amount.')
    return done({ ...state, companyWallet: { balance: roundLIVD(company.balance + amount) } })
  }
  if (type === 'TASK_CREATE') {
    const task = payload.task
    if (!task || Object.keys(validateTask(task, now)).length)
      return fail('Check the task requirements and budget.')
    if (items.some((item) => item.id === task.id)) return fail('This task already exists.')
    const budget = roundLIVD(task.reward * task.slots)
    if (budget > company.balance)
      return fail('Add demo LIVD to the company account before funding this task.')
    return done({
      ...state,
      requests: [
        { ...task, budget, claimed: 0, isOwn: true, closed: false, createdAt: date },
        ...state.requests,
      ],
      companyWallet: { balance: roundLIVD(company.balance - budget) },
      taskFunding: {
        ...state.taskFunding,
        [task.id]: { remaining: budget, accepted: 0, paid: 0, refunded: 0, funded: true },
      },
      notifications: notice(
        'Your task is ready',
        'The demo budget is reserved. Contributors can now join this task.',
      ),
    })
  }
  if (!task) return fail('This task is no longer available.')
  const funding = fundingFor(state, task)
  const open = availability(state, task, now) === 'Open'

  if (type === 'TASK_JOIN') {
    if (!open) return fail('This task is not accepting new contributions.')
    if (application && status !== 'Withdrawn') return fail('You have already joined this task.')
    if (!payload.accepted)
      return fail('Accept the task requirements and permitted use to continue.')
    return done({
      ...state,
      applications: updateApplication({
        requestId: task.id,
        status: 'Interested',
        date,
        note: payload.note || '',
        termsAccepted: true,
        scope: taskDetails(task).scope,
        agreedReward: task.reward,
        revision: 0,
      }),
    })
  }
  if (type === 'TASK_SUBMIT') {
    if (!open) return fail('This task is not accepting new contributions.')
    if (!application || !['Interested', 'Changes requested'].includes(status))
      return fail('Join the task before submitting your experience.')
    if (!payload.accepted || !payload.note || payload.note.trim().length < 40)
      return fail('Add at least 40 characters of context and confirm your rights.')
    if (
      !Array.isArray(payload.files) ||
      payload.files.length > 5 ||
      payload.files.some(
        (file) =>
          !file?.id || !Number.isFinite(file.size) || file.size < 0 || file.size > 25 * 1024 * 1024,
      ) ||
      payload.files.reduce((total, file) => total + file.size, 0) > 50 * 1024 * 1024
    )
      return fail('Check your submission files.')
    return done({
      ...state,
      applications: updateApplication({
        ...application,
        id: application.id || id,
        status: 'Submitted',
        note: payload.note.trim(),
        files: payload.files,
        submittedAt: date,
        revision: (application.revision || 0) + 1,
        termsAccepted: true,
        sample: !!payload.sample,
      }),
      notifications: notice(
        'Submission ready for review',
        'Your submission is saved. Switch to the company view to preview its review.',
      ),
    })
  }
  if (type === 'TASK_WITHDRAW') {
    if (!application || ['Paid', 'Rejected', 'Withdrawn'].includes(status))
      return fail('This contribution cannot be withdrawn.')
    return done({
      ...state,
      applications: updateApplication({ ...application, status: 'Withdrawn', withdrawnAt: date }),
    })
  }
  if (type === 'TASK_REVIEW') {
    if (status !== 'Submitted') return fail('Only a submitted contribution can be reviewed.')
    if (!['accept', 'revise', 'reject'].includes(payload.decision))
      return fail('Choose a review decision.')
    if (payload.decision !== 'accept' && (payload.feedback || '').trim().length < 10)
      return fail('Explain the requested change or rejection in at least 10 characters.')
    if (payload.decision !== 'accept') {
      const nextStatus = payload.decision === 'revise' ? 'Changes requested' : 'Rejected'
      return done({
        ...state,
        applications: updateApplication({
          ...application,
          status: nextStatus,
          feedback: payload.feedback.trim(),
          reviewedAt: date,
        }),
        notifications: notice(nextStatus, task.title),
      })
    }
    if (!payload.checked)
      return fail('Confirm that the submission meets the published requirements.')
    if (
      !funding.funded ||
      funding.remaining < task.reward ||
      task.claimed + funding.accepted >= task.slots ||
      task.closed
    )
      return fail('The task has insufficient reserved funds or is closed.')
    const receipt = {
      id,
      requestId: task.id,
      title: task.title,
      amount: task.reward,
      currency: 'LIVD',
      date,
      scope: taskDetails(task).scope,
      files: application.files || [],
      context: application.note,
      contributor: state.profile.name || 'Contributor',
      buyer: task.team,
      demo: true,
      network: 'Browser-local simulation; no blockchain transaction',
    }
    return done({
      ...state,
      applications: updateApplication({
        ...application,
        status: 'Paid',
        reviewedAt: date,
        receipt,
        feedback: payload.feedback?.trim() || '',
      }),
      taskFunding: {
        ...state.taskFunding,
        [task.id]: {
          ...funding,
          remaining: roundLIVD(funding.remaining - task.reward),
          paid: roundLIVD(funding.paid + task.reward),
          accepted: funding.accepted + 1,
        },
      },
      wallet: { ...state.wallet, earnings: roundLIVD(state.wallet.earnings + task.reward) },
      transactions: [
        {
          id,
          type: 'earning',
          label: 'Accepted task · ' + task.title,
          amount: task.reward,
          date,
          demo: true,
          receipt,
        },
        ...state.transactions,
      ],
      notifications: notice('Your contribution earned LIVD', task.title),
    })
  }
  if (type === 'TASK_TOGGLE') {
    if (!task.isOwn) return fail('Only your company tasks can be opened or closed here.')
    if (
      state.applications.some(
        (item) =>
          item.requestId === task.id &&
          ['Submitted', 'Changes requested'].includes(taskStatus(item)),
      )
    )
      return fail('Finish the pending review before closing this task.')
    const reopen = task.closed || !funding.funded
    const amount = reopen
      ? roundLIVD(Math.max(0, task.slots - task.claimed - funding.accepted) * task.reward)
      : funding.remaining
    if (reopen && (new Date(task.deadline + 'T23:59:59').getTime() < now || !amount))
      return fail('A filled or expired task cannot be reopened.')
    if (reopen && amount > company.balance)
      return fail('Add demo LIVD to the company account before funding this task.')
    return done({
      ...state,
      requests: state.requests.map((item) =>
        item.id === task.id ? { ...item, closed: !reopen } : item,
      ),
      companyWallet: { balance: roundLIVD(company.balance + (reopen ? -amount : amount)) },
      taskFunding: {
        ...state.taskFunding,
        [task.id]: {
          ...funding,
          remaining: reopen ? amount : 0,
          refunded: funding.refunded + (reopen ? 0 : amount),
          funded: reopen,
        },
      },
    })
  }
  return fail('Unknown task action.')
}
