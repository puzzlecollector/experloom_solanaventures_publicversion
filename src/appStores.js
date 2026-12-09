// Where to get the Experloom mobile app. The Solana dApp Store listing is an on-chain NFT browsed on-device,
// so the only official link is the device deep link (opens the store on Seeker / Saga).
export const DAPP_STORE_DEEP_LINK = 'solanadappstore://details?id=com.experloom.app'
export const DAPP_STORE_QR = '/app/dapp-store-qr.svg'
export const inAppShell = () =>
  typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.()
export const APP_STORES = [
  {
    id: 'solana',
    name: 'Solana dApp Store',
    note: 'Seeker · Saga · Android',
    live: true,
    href: DAPP_STORE_DEEP_LINK,
  },
  { id: 'google', name: 'Google Play', note: 'Android', live: false },
  { id: 'apple', name: 'App Store', note: 'iPhone · iPad', live: false },
]
