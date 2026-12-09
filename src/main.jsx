import { CHAIN } from './network.js'
import React, { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate, useSearchParams } from 'react-router-dom'
import '@fontsource-variable/archivo'
import '@fontsource-variable/inter'
import '@fontsource/noto-sans-kr/400.css'
import '@fontsource/noto-sans-kr/500.css'
import '@fontsource/noto-sans-kr/600.css'
import '@fontsource/noto-sans-kr/700.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import { StoreProvider } from './store'
import { MotionProvider } from './motion'
import { AppLayout } from './components'
import Home from './v6/Home'
import UseCases from './v6/UseCases'
import { SoundProvider } from './v5/Sound'
import TouchViewportAnchor from './v5/TouchViewportAnchor'
const Explore = lazy(() => import('./pages/Explore'))
const ExperienceDetail = lazy(() => import('./pages/ExperienceDetail'))
const Contribute = lazy(() => import('./pages/Contribute'))
const Workspace = lazy(() => import('./pages/Workspace'))
const Requests = lazy(() => import('./marketplace/Tasks'))
const Company = lazy(() => import('./marketplace/Company'))
const ExperienceModel = lazy(() => import('./pages/ExperienceModel'))
import Information from './pages/Information'
import GetApp from './pages/GetApp'
import Protocol from './pages/Protocol'
import Manifesto from './pages/Manifesto'
import { routerBase, tr } from './locale'
import './styles.css'
import './responsive.css'
import './story.css'
import './v5/cinema.css'
import './v5/edition-three.css'
import './v5/mobile.css'
import './v5/mobile-fit.css'
import './localization.css'
import './marketplace/marketplace.css'
import './live/live.css'
import './v6/v6.css'
import './v6/feature-stories.css'

function ContributionRoute() {
  const [params] = useSearchParams()
  const request = params.get('request')
  return request ? (
    <Navigate to={`/requests?brief=${encodeURIComponent(request)}`} replace />
  ) : (
    <Contribute />
  )
}

function App() {
  return (
    <MotionProvider>
      <SoundProvider>
        <StoreProvider>
          <BrowserRouter basename={routerBase}>
            <TouchViewportAnchor />
            <AppLayout>
              <Suspense
                fallback={
                  <div className="market-loading" role="status">
                    {tr('Opening your workspace…')}
                  </div>
                }
              >
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/explore" element={<Explore />} />
                  <Route path="/use-cases" element={<UseCases />} />
                  <Route path="/experience/:id" element={<ExperienceDetail />} />
                  <Route path="/contribute" element={<ContributionRoute />} />
                  <Route path="/workspace/:tab?" element={<Workspace />} />
                  <Route path="/requests" element={<Requests />} />
                  <Route path="/companies" element={<Company />} />
                  <Route path="/experience-model" element={<ExperienceModel />} />
                  <Route path="/protocol" element={<Protocol />} />
                  <Route path="/about" element={<Manifesto />} />
                  <Route path="/app" element={<GetApp />} />
                  <Route path="/privacy" element={<Information type="privacy" />} />
                  <Route path="/terms" element={<Information type="terms" />} />
                  <Route path="*" element={<Information type="404" />} />
                </Routes>
              </Suspense>
            </AppLayout>
          </BrowserRouter>
        </StoreProvider>
      </SoundProvider>
    </MotionProvider>
  )
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

// Android / Solana Seeker: expose the Mobile Wallet Adapter (Phantom, Solflare,
// Backpack, Seed Vault …) through the same wallet-standard registry as extensions.
// Inside the Experloom dApp Store app the native MWA bridge replaces the web adapter (a WebView cannot host MWA).
if (window.Capacitor?.isNativePlatform?.())
  import('./live/nativeWallet.js').then((m) => m.registerNativeWallet()).catch(() => {})
else if (/Android/i.test(navigator.userAgent))
  import('@solana-mobile/wallet-standard-mobile')
    .then(
      ({
        registerMwa,
        createDefaultAuthorizationCache,
        createDefaultChainSelector,
        createDefaultWalletNotFoundHandler,
      }) =>
        registerMwa({
          appIdentity: { name: 'Experloom', uri: window.location.origin, icon: 'favicon.svg' },
          authorizationCache: createDefaultAuthorizationCache(),
          chains: [CHAIN],
          chainSelector: createDefaultChainSelector(),
          onWalletNotFound: createDefaultWalletNotFoundHandler(),
        }),
    )
    .catch(() => {})
