import { Link } from 'react-router-dom'
import { Smartphone, ArrowUpRight, QrCode } from 'lucide-react'
import { tr } from '../locale'
import { Eyebrow } from '../components'
import { APP_STORES, DAPP_STORE_QR, inAppShell } from '../appStores'

export default function GetApp() {
  const inApp = inAppShell()
  return (
    <div className="app-page get-app-page">
      <div className="page-container">
        <div className="page-breadcrumb">
          <Link to="/">{tr('Experloom')}</Link>
          <span>{tr('/')}</span>
          <span>{tr('Get the app')}</span>
        </div>
        <div className="information-heading">
          <Eyebrow>{tr('EXPERLOOM MOBILE')}</Eyebrow>
          <h1>
            {tr('Your experience,')}
            <br />
            <em>{tr('in your pocket.')}</em>
          </h1>
          <p>
            {tr(
              inApp
                ? 'You are already using the Experloom app. Wallet sign-in and payments run through Mobile Wallet Adapter on this phone.'
                : 'Sell experiences, pick up paid data tasks and approve payments with your phone’s Solana wallet. The app uses Mobile Wallet Adapter with Phantom, Solflare, Backpack or Seed Vault.',
            )}
          </p>
        </div>
        <div className="get-app-grid">
          {APP_STORES.map((store) => (
            <section key={store.id} className={`get-app-card${store.live ? ' is-live' : ''}`}>
              <div className="get-app-card-head">
                <Smartphone size={22} />
                <div>
                  <strong>{store.name}</strong>
                  <small>{tr(store.note)}</small>
                </div>
                <span className="get-app-status">
                  {tr(store.live ? 'Available' : 'Coming soon')}
                </span>
              </div>
              {store.live ? (
                <>
                  <img
                    className="get-app-qr"
                    src={DAPP_STORE_QR}
                    alt={tr('QR code that opens Experloom in the Solana dApp Store')}
                    width="180"
                    height="180"
                  />
                  <p>
                    {tr(
                      'Scan with a Solana phone (Seeker or Saga), or open this page on the phone and tap the button.',
                    )}
                  </p>
                  <a className="btn btn-dark get-app-open" href={store.href}>
                    {tr('Open in the dApp Store')}
                    <ArrowUpRight size={16} />
                  </a>
                </>
              ) : (
                <>
                  <div className="get-app-qr is-placeholder" aria-hidden="true">
                    <QrCode size={48} strokeWidth={1.2} />
                  </div>
                  <p>
                    {tr(
                      'We are preparing this release. Until then, experloom.com works in any mobile browser with a Solana wallet.',
                    )}
                  </p>
                  <button className="btn btn-dark-outline get-app-open" disabled>
                    {tr('Coming soon')}
                  </button>
                </>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
