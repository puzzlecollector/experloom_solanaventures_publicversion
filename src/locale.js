import baseKorean from './i18n/ko.json'
import marketplaceKorean from './i18n/marketplace.ko.json'
import liveKorean from './i18n/live.ko.json'
import currencyKorean from './i18n/currency.ko.json'
import { mainnetText } from './network.js'
const korean = { ...baseKorean, ...marketplaceKorean, ...liveKorean, ...currencyKorean }

export const isKorean = /^\/ko(?:\/|$)/.test(window.location.pathname)
export const locale = isKorean ? 'ko-KR' : 'en-US'
export const language = isKorean ? 'ko' : 'en'
export const routerBase = isKorean ? '/ko' : '/'

const normalized = (value) => value.replace(/\s+/g, ' ').trim()
const lowerCase = new Map(Object.entries(korean).map(([key, value]) => [key.toLowerCase(), value]))
// Old browser workspaces may already contain complete English notifications.
// Translate their known sentence patterns without changing the stored record.
const legacyMessages = [
  [/^Accepted task · (.+)$/, 'Accepted task · {0}'],
  [/^(.+) is now in your local marketplace\.$/, '{0} is now in your local marketplace.'],
  [/^(\d+) experiences? added to your library\.$/, '{0} experiences added to your library.'],
  [/^(.+) · local ownership record updated\.$/, '{0} · local ownership record updated.'],
  [/^(.+) · simulated income added\.$/, '{0} · simulated income added.'],
]

// Translation happens at the React presentation boundary. Stored category IDs,
// prices, ownership records, form values and the user's own uploads stay intact.
export function tr(value, parameters) {
  if (Array.isArray(value)) return value.map((item) => tr(item))
  if (typeof value !== 'string') return value
  const key = normalized(value)
  let result = value
  if (isKorean) {
    const translated = korean[key] ?? lowerCase.get(key.toLowerCase())
    if (translated !== undefined) {
      const leading = /^\s/.test(value) ? ' ' : ''
      const trailing = /\s$/.test(value) ? ' ' : ''
      result = leading + translated + trailing
    } else {
      const pattern = legacyMessages.find(([expression]) => expression.test(key))
      if (pattern) return tr(pattern[1], key.match(pattern[0]).slice(1))
      if (window.__EXPERLOOM_I18N_AUDIT__ && /[A-Za-z]{2}/.test(key) && !/[가-힣]/.test(key)) {
        ;(window.__EXPERLOOM_MISSING_TRANSLATIONS__ ??= new Set()).add(key)
      }
    }
  }
  result = mainnetText(value, result, isKorean)
  if (parameters) {
    result = result.replace(/\{(\d+)\}/g, (match, index) =>
      index < parameters.length ? String(tr(parameters[index])) : match,
    )
  }
  return result
}

export function localizedPath(pathname) {
  return (isKorean ? '/ko' : '') + (pathname.startsWith('/') ? pathname : '/' + pathname)
}

export const searchText = (values) =>
  values
    .flatMap((value) => [
      value,
      typeof value === 'string'
        ? (korean[normalized(value)] ?? lowerCase.get(normalized(value).toLowerCase()) ?? value)
        : value,
    ])
    .join(' ')
    .normalize('NFC')
    .toLocaleLowerCase(locale)

export function alternateLanguageURL() {
  const pathname = isKorean
    ? window.location.pathname.replace(/^\/ko(?=\/|$)/, '') || '/'
    : '/ko' + window.location.pathname
  return pathname + window.location.search + window.location.hash
}

document.documentElement.lang = language
