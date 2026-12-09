import { createContext, useContext } from 'react'
import { tr, locale } from './locale'
import { licenseTypes } from './data'
import { useLiveStore } from './live/useLiveStore'
import { uploadFile, getRemoteFile, removeRemoteFile } from './live/client'

const Store = createContext(null)
export function StoreProvider({ children }) {
  const value = useLiveStore()
  return <Store.Provider value={value}>{tr(children)}</Store.Provider>
}
export const useStore = () => useContext(Store)
// Experiences are priced in SOL; company tasks in USDC, USDT or SOL (LIVD: coming soon).
export const money = (value, currency = 'SOL') =>
  new Intl.NumberFormat(locale, {
    maximumFractionDigits: value % 1 ? (currency === 'SOL' ? 4 : 2) : 0,
  }).format(value || 0) +
  ' ' +
  currency
/** "48 USDC · 0.024 SOL" from { USDC: 48, SOL: 0.024 } (zero entries hidden unless all are zero). */
export const moneyTotals = (totals = {}, fallback = 'USDC') => {
  const parts = ['SOL', 'USDC', 'USDT', 'LIVD']
    .filter((c) => totals[c])
    .map((c) => money(totals[c], c))
  return parts.length ? parts.join(' · ') : money(0, fallback)
}
export const sumBy = (items, value, currency) =>
  items.reduce((acc, item) => {
    const c = currency(item) || 'USDC'
    acc[c] = (acc[c] || 0) + (value(item) || 0)
    return acc
  }, {})
export const priceFor = (item, license = 'research') =>
  +(item.price * (licenseTypes[license]?.multiplier ?? 1)).toFixed(item.currency === 'SOL' ? 4 : 2)
export const dateLabel = (date) =>
  new Date(date).toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' })
export const putFile = uploadFile
export const getFile = getRemoteFile
export const deleteFile = removeRemoteFile
export async function clearFiles() {
  throw new Error('Shared records cannot be erased by clearing browser storage.')
}

export function downloadJSON(value, name) {
  downloadBlob(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }), name)
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
