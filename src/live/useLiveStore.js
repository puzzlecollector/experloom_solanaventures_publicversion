import { MAINNET, CHAIN } from '../network.js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  api,
  connectDemo,
  connectExternal,
  disconnectWallet,
  signPayment,
  verifyEmailLogin,
} from './client'
import { randomId } from '../crypto'
import { seedExperiences, seedRequests } from '../data'

const EMPTY = {
  version: 2,
  network: CHAIN,
  profile: { name: 'Guest', organization: '', bio: '', interests: [] },
  wallet: { connected: false, balance: 0, earnings: 0 },
  companyWallet: { balance: 0 },
  listings: [],
  requests: [],
  applications: [],
  taskFunding: {},
  purchases: [],
  knowledgeOwners: {},
  assetTransfers: [],
  transactions: [],
  notifications: [],
  operations: [],
  rights: [],
  address: '',
}
const localKey = (address) =>
  (MAINNET ? 'experloom.mainnet.ui.' : 'experloom.devnet.ui.') + (address || 'guest')
const localInitial = () => ({ saved: [], cart: [], draft: null, consented: false })
function localState(address) {
  try {
    return { ...localInitial(), ...JSON.parse(localStorage.getItem(localKey(address)) || '{}') }
  } catch {
    return localInitial()
  }
}
export function useLiveStore() {
  const [remote, setRemote] = useState({
    state: EMPTY,
    experiences: [],
    requests: [],
    config: null,
  })
  const [ui, setUI] = useState(() => localState(''))
  const [loading, setLoading] = useState(true),
    [connectionError, setConnectionError] = useState('')
  const [toast, setToast] = useState(null),
    [storageError, setStorageError] = useState(false)
  const [payment, setPayment] = useState(null),
    [busy, setBusy] = useState(false)
  const current = useRef(remote),
    local = useRef(ui),
    lock = useRef(false),
    timer = useRef(null),
    addressRef = useRef('')
  const refreshVersion = useRef(0)
  current.current = remote
  local.current = ui
  const notify = useCallback((message, kind = 'success') => {
    clearTimeout(timer.current)
    setToast({ message, kind })
    timer.current = setTimeout(() => setToast(null), kind === 'error' ? 8500 : 4500)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  const refresh = useCallback(async () => {
    const version = ++refreshVersion.current
    try {
      const result = await api('state')
      if (version !== refreshVersion.current) return result
      if (addressRef.current !== result.state.address) {
        const next = localState(result.state.address)
        if (!addressRef.current && result.state.address) {
          const guest = local.current
          next.cart = [
            ...next.cart,
            ...guest.cart.filter(
              (line) => !next.cart.some((existing) => existing.datasetId === line.datasetId),
            ),
          ]
          next.saved = [...new Set([...next.saved, ...guest.saved])]
          next.draft = next.draft || guest.draft
        }
        addressRef.current = result.state.address
        setUI(next)
      }
      current.current = result
      setRemote(result)
      setConnectionError('')
      return result
    } catch (error) {
      setConnectionError(error.message)
      throw error
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    refresh().catch(() => {})
    const visibility = () => {
      if (document.visibilityState === 'visible') refresh().catch(() => {})
    }
    window.addEventListener('focus', visibility)
    const updates = setInterval(() => {
      if (document.visibilityState === 'visible' && !lock.current) refresh().catch(() => {})
    }, 30000)
    return () => {
      window.removeEventListener('focus', visibility)
      clearInterval(updates)
    }
  }, [refresh])
  useEffect(() => {
    const changed = async () => {
      await api('auth/logout', { method: 'POST', body: {} }).catch(() => {})
      await refresh().catch(() => {})
      notify(
        'Your wallet account changed. Connect again to verify the new Solana address.',
        'error',
      )
    }
    window.addEventListener('experloom:wallet-changed', changed)
    return () => window.removeEventListener('experloom:wallet-changed', changed)
  }, [refresh, notify])
  useEffect(() => {
    try {
      localStorage.setItem(localKey(addressRef.current), JSON.stringify(ui))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }, [ui])
  const requireLogin = () => {
    if (!current.current.state.address) {
      window.dispatchEvent(new Event('experloom:open-wallet'))
      throw new Error('Connect a Solana wallet or create a test account first.')
    }
    return current.current.state.address
  }
  const authenticate = useCallback(
    async (choice) => {
      if (lock.current)
        throw new Error('Wait for the current payment to finish before switching accounts.')
      if (typeof choice === 'string') await connectDemo(choice)
      else await connectExternal(choice)
      await refresh()
      notify('Your wallet signature was verified. You are signed in.')
    },
    [refresh, notify],
  )
  const authenticateEmail = useCallback(
    async (email, code) => {
      if (lock.current)
        throw new Error('Wait for the current payment to finish before switching accounts.')
      await verifyEmailLogin(email, code)
      await refresh()
      notify('You are signed in with your email.')
    },
    [refresh, notify],
  )
  const disconnect = useCallback(async () => {
    if (lock.current)
      throw new Error('Wait for the current payment to finish before disconnecting.')
    await disconnectWallet()
    await refresh()
  }, [refresh])
  const continuePayment = async (operation, activeAddress) => {
    let result = operation
    setPayment({ ...result, phase: 'Preparing your payment…' })
    if (result.status === 'prepared') {
      const wire = result.serverSigned ? undefined : await signPayment(result.wire, activeAddress)
      setPayment({ ...result, phase: 'Submitting to Solana devnet…' })
      result = await api(`operations/${result.id}/submit`, { method: 'POST', body: { wire } })
    } else if (result.status === 'submitted') {
      result = await api(`operations/${result.id}/submit`, { method: 'POST', body: {} })
    }
    for (
      let attempt = 0;
      attempt < 45 && !['confirmed', 'failed'].includes(result.status);
      attempt++
    ) {
      setPayment({ ...result, phase: 'Waiting for Solana finality…' })
      await new Promise((resolve) => setTimeout(resolve, 1800))
      result = await api(`operations/${result.id}`)
    }
    if (result.status === 'failed')
      throw new Error(result.error || 'This transaction expired. Please try again.')
    if (result.status !== 'confirmed')
      throw new Error(
        'Solana is still confirming this payment. Resume it from your wallet; do not pay again.',
      )
    if (!result.receipt) result = await api(`operations/${result.id}`)
    setPayment({ ...result, phase: 'Finalized on Solana devnet.' })
    await refresh()
    return result.receipt
  }
  const pay = async (kind, body = {}, resumeId) => {
    const activeAddress = requireLogin()
    if (lock.current) throw new Error('A payment is already in progress.')
    lock.current = true
    setBusy(true)
    try {
      setPayment({ kind, phase: 'Preparing your payment…' })
      const operation = resumeId
        ? await api(`operations/${resumeId}`)
        : await api('operations', {
            method: 'POST',
            headers: { 'Idempotency-Key': randomId() },
            body: { ...body, kind },
          })
      return await continuePayment(operation, activeAddress)
    } catch (error) {
      setPayment(null)
      await refresh().catch(() => {})
      throw error
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  const checkout = async ({ organization, accepted }) => {
    const receipt = await pay('purchase', { items: local.current.cart, organization, accepted })
    setUI((old) => ({ ...old, cart: [] }))
    notify('Payment finalized. Your licensed files are ready.')
    return receipt
  }
  const faucet = async () => {
    const receipt = await pay('faucet')
    notify('Test LIVD is available in your wallet. It has no monetary value.')
    return receipt
  }
  const publishExperience = async (item) => {
    requireLogin()
    const result = await api('assets', { method: 'POST', body: item })
    setUI((old) => ({ ...old, draft: null }))
    await refresh()
    return result
  }
  const taskAction = async (type, payload = {}) => {
    try {
      requireLogin()
      const requests = current.current.requests
      if (type === 'TASK_COMPANY_CREDIT') await faucet()
      else if (type === 'TASK_CREATE') {
        const task = await api('tasks', { method: 'POST', body: payload.task })
        await pay('fund-task', { taskId: task.id })
        await refresh()
      } else if (['TASK_JOIN', 'TASK_SUBMIT', 'TASK_WITHDRAW'].includes(type)) {
        await api(`tasks/${payload.requestId}/applications`, {
          method: 'POST',
          body: {
            ...payload,
            action: { TASK_JOIN: 'join', TASK_SUBMIT: 'submit', TASK_WITHDRAW: 'withdraw' }[type],
          },
        })
      } else if (type === 'TASK_REVIEW') {
        const application = current.current.state.applications.find((a) =>
          payload.applicationId
            ? a.id === payload.applicationId
            : a.requestId === payload.requestId,
        )
        if (!application) throw new Error('Submission not found.')
        if (payload.decision === 'accept')
          await pay('payout', { applicationId: application.id, checked: payload.checked })
        else await api(`applications/${application.id}`, { method: 'POST', body: payload })
      } else if (type === 'TASK_TOGGLE') {
        const task = requests.find((t) => t.id === payload.requestId)
        if (!task) throw new Error('Task not found.')
        if (['draft', 'closed'].includes(task.status)) await pay('fund-task', { taskId: task.id })
        else if (current.current.state.taskFunding[task.id]?.remaining > 0)
          await pay('refund-task', { taskId: task.id })
        else await api(`tasks/${task.id}/close-empty`, { method: 'POST', body: {} })
      } else throw new Error('This task action is not available.')
      await refresh()
      return true
    } catch (error) {
      notify(error.message, 'error')
      return false
    }
  }
  const dispatch = useCallback(
    (action) => {
      const { type, payload } = action
      if (type === 'SAVE')
        setUI((old) => ({
          ...old,
          saved: old.saved.includes(payload)
            ? old.saved.filter((v) => v !== payload)
            : [...old.saved, payload],
        }))
      else if (type === 'CART_ADD')
        setUI((old) => ({
          ...old,
          cart: [...old.cart.filter((v) => v.datasetId !== payload.datasetId), payload],
        }))
      else if (type === 'CART_REMOVE')
        setUI((old) => ({ ...old, cart: old.cart.filter((v) => v.datasetId !== payload) }))
      else if (type === 'CART_LICENSE')
        setUI((old) => ({
          ...old,
          cart: old.cart.map((v) =>
            v.datasetId === payload.id ? { ...v, license: payload.license } : v,
          ),
        }))
      else if (type === 'DRAFT') {
        if (action.address !== undefined && action.address !== current.current.state.address) return
        setUI((old) => ({ ...old, draft: payload }))
      } else if (type === 'CONSENT') setUI((old) => ({ ...old, consented: true }))
      else if (type === 'READ_NOTIFICATIONS') {
        if (!current.current.state.address) return
        return api('notifications/read', { method: 'POST', body: {} })
          .then(refresh)
          .catch((error) => notify(error.message, 'error'))
      } else if (type === 'PROFILE')
        return api('profile', { method: 'PATCH', body: payload })
          .then(refresh)
          .catch((error) => {
            notify(error.message, 'error')
            return false
          })
      else if (type === 'LISTING_STATUS' || type === 'LISTING_UPDATE') {
        const item = current.current.experiences.find(
          (e) => e.id === (type === 'LISTING_STATUS' ? payload : payload.id),
        )
        return api(`assets/${item?.id}`, {
          method: 'PATCH',
          body: type === 'LISTING_STATUS' ? { paused: !item.paused } : payload,
        })
          .then(refresh)
          .catch((error) => {
            notify(error.message, 'error')
            return false
          })
      } else if (type !== 'READ_NOTIFICATIONS')
        notify('This action requires a verified devnet transaction.', 'error')
    },
    [notify, refresh],
  )
  const fallbackExperiences = seedExperiences.map((item) => ({
    ...item,
    previewOnly: true,
    paused: true,
  }))
  const state = { ...remote.state, ...ui }
  return {
    state,
    dispatch,
    taskAction,
    notify,
    toast,
    storageError,
    loading,
    connectionError,
    balanceError: remote.balanceError,
    busy,
    payment,
    config: remote.config,
    experiences: loading || connectionError ? fallbackExperiences : remote.experiences,
    requests:
      loading || connectionError
        ? seedRequests.map((item) => ({ ...item, status: 'draft', previewOnly: true }))
        : remote.requests,
    refresh,
    live: true,
    authenticate,
    authenticateEmail,
    disconnect,
    checkout,
    faucet,
    publishExperience,
    pay,
    clearPayment: () => setPayment(null),
  }
}
