import { Buffer } from "buffer";
(globalThis as any).Buffer = (globalThis as any).Buffer || Buffer;

import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import "@solana/wallet-adapter-react-ui/styles.css";
import "@fontsource-variable/archivo";
import "@fontsource-variable/inter";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource-variable/noto-sans-kr";
import "./index.css";
import App from "./App";
import { BumpProvider, CfgContext } from "./lib/data";
import type { Cfg } from "./lib/chain";
import { ToastProvider } from "./components/Toast";

function Root() {
  const [cfg, setCfg] = useState<Cfg | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/config")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("config " + r.status))))
      .then(setCfg)
      .catch((e) => setErr(String(e.message || e)));
  }, []);
  if (err) return <div className="boot">Experloom server unreachable — {err}</div>;
  if (!cfg) return <div className="boot">EXPERLOOM</div>;
  return (
    <CfgContext.Provider value={cfg}>
      {/* Wallet Standard auto-detects Phantom, Solflare, Backpack, Glow…; Mobile Wallet Adapter
          (Seeker / Android) is added automatically by the provider on mobile. */}
      <ConnectionProvider endpoint={cfg.rpc} config={{ commitment: "confirmed" }}>
        <WalletProvider wallets={[]} autoConnect>
          <WalletModalProvider>
            <BumpProvider>
              <ToastProvider>
                <BrowserRouter>
                  <App />
                </BrowserRouter>
              </ToastProvider>
            </BumpProvider>
          </WalletModalProvider>
        </WalletProvider>
      </ConnectionProvider>
    </CfgContext.Provider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
