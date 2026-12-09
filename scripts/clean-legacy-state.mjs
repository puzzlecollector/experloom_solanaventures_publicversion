import { readFile, writeFile } from 'node:fs/promises'
import { parse } from '@babel/parser'
const root = new URL('../', import.meta.url)
async function removeFunctions(file, names) {
  const path = new URL(file, root), source = await readFile(path, 'utf8')
  const ast = parse(source, { sourceType: 'module', plugins: ['jsx'] })
  const ranges = ast.program.body.filter(node => node.type === 'FunctionDeclaration' && names.includes(node.id.name)).map(node => [node.start, node.end])
  let result = source
  for (const [start, end] of ranges.reverse()) result = result.slice(0, start) + result.slice(end)
  await writeFile(path, result)
}
await removeFunctions('src/components.jsx', ['WalletModal', 'CartModal'])
await removeFunctions('src/pages/Workspace.jsx', ['Overview', 'EarningsChart', 'Contributions', 'Library', 'ProfileSettings'])
const storePath = new URL('src/store.jsx', root), old = await readFile(storePath, 'utf8')
const blobStart = old.indexOf('export function downloadJSON(')
const blobHelpers = old.slice(blobStart)
await writeFile(storePath, `import { createContext, useContext } from 'react'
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
export const money = value => new Intl.NumberFormat(locale, { maximumFractionDigits: value % 1 ? 2 : 0 }).format(value) + ' LIVD'
export const priceFor = (item, license = 'research') => +(item.price * (licenseTypes[license]?.multiplier ?? 1)).toFixed(2)
export const dateLabel = date => new Date(date).toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' })
export const putFile = uploadFile
export const getFile = getRemoteFile
export const deleteFile = removeRemoteFile
export async function clearFiles() { throw new Error('Shared records cannot be erased by clearing browser storage.') }

${blobHelpers}`)
const sharedPath = new URL('src/marketplace/Shared.jsx', root)
let shared = await readFile(sharedPath, 'utf8')
const ast = parse(shared, { sourceType: 'module', plugins: ['jsx'] })
const demo = ast.program.body.find(node => node.type === 'ExportNamedDeclaration' && node.declaration?.id?.name === 'DemoNotice')
shared = shared.slice(0, demo.start) + 'export function DemoNotice() { return <DevnetNotice /> }' + shared.slice(demo.end)
await writeFile(sharedPath, shared)
console.log('Removed obsolete local-money reducers and simulated checkout/account screens.')
