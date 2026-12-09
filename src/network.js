// Network chosen by the server for this host (injected into index.html). Vite dev can override with ?net=mainnet.
const injected = typeof window !== 'undefined' ? window.__EXPERLOOM_NETWORK : null
export const MAINNET =
  injected === 'mainnet' ||
  (!!import.meta.env?.DEV &&
    typeof window !== 'undefined' &&
    /[?&]net=mainnet\b/.test(window.location.search))
export const CHAIN = MAINNET ? 'solana:mainnet' : 'solana:devnet'
export const GENESIS = MAINNET
  ? '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d'
  : 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
export const CAIP_SCOPE = 'solana:' + GENESIS.slice(0, 32)
export const PUBLIC_RPC = MAINNET
  ? 'https://api.mainnet-beta.solana.com'
  : 'https://api.devnet.solana.com'
export const explorerSuffix = MAINNET ? '' : '?cluster=devnet'
export const DEVNET_DEMO_URL = 'https://devnet.experloom.com'
export const MAINNET_URL = 'https://experloom.com'

// Whole sentences whose meaning changes on mainnet (word swaps would be wrong here).
const MAINNET_SENTENCES = {
  'What works in this devnet release?': 'What works on mainnet today?',
  'Sign in with any Solana wallet or a test account, get free test USDC, USDT and SOL, publish an encrypted contribution, buy or license experiences, fund a company task, submit work, approve it and see the payout on Solana Explorer. Test tokens have no monetary value; mainnet follows a security review.':
    'Sign in with any Solana wallet, publish an encrypted contribution priced in SOL, buy or license experiences, fund a company task in USDC, USDT or SOL, submit work, approve it and see the payout on Solana Explorer. It is a beta with per-listing and per-task limits; the devnet demo at devnet.experloom.com has free test tokens.',
  'Buyers pay for relevant, usable contributions. Uploading alone does not earn a reward. Sample briefs use test USDC; community tasks open after their budgets are funded.':
    'Buyers pay for relevant, usable contributions. Uploading alone does not earn a reward. Sample briefs are illustrative; real tasks open after their budgets are funded on-chain.',
  'SOLANA DEVNET': 'SOLANA MAINNET · BETA',
  'Manage test wallet': 'Manage wallet',
  'Real test transactions. No real-money payments.': 'Real payments on Solana mainnet (beta).',
  'Devnet test USDC, USDT and SOL have no monetary value. Uploaded files are encrypted on IPFS; access follows the agreed license.':
    'Payments use real SOL, USDC and USDT and cannot be reversed. Beta limits apply per listing and per task. Uploaded files are encrypted on IPFS; access follows the agreed license.',
  'Your Solana devnet wallet': 'Your Solana wallet',
  'SOL · USDC · USDT · DEVNET': 'SOL · USDC · USDT',
  'Test tokens only. No monetary value.':
    'Real funds on Solana mainnet. Experloom never holds your keys.',
  'Phantom: enable Testnet Mode in Settings, then select Solana Devnet. MetaMask: use an up-to-date Chrome extension with a Solana account; this app requests devnet permission.':
    'Phantom, Solflare and Backpack work on desktop and mobile. MetaMask: use an up-to-date Chrome extension with a Solana account.',
  'Click Get test USDC, USDT & SOL after signing in. The site pays every network fee, so you never need SOL for fees. If a test token is hidden in your wallet, verify your balance on Solana Explorer.':
    'The site pays every network fee, so you never need extra SOL for fees. Purchases need SOL; funding a task needs the USDC, USDT or SOL you choose.',
  'On mobile, open this site inside Phantom. MetaMask’s mobile app does not support this Solana devnet demo; the browser test accounts also work on phones.':
    'On mobile, open this site inside Phantom, Solflare or Backpack, or use the Experloom app from the Solana dApp Store.',
  'This is a working Solana devnet marketplace with wallet authentication, shared accounts, encrypted IPFS files and verified test-token payments. Sample accounts and datasets are fictional; uploaded material should be synthetic or properly licensed.':
    'This is a Solana mainnet marketplace (beta) with wallet authentication, encrypted IPFS files and verified on-chain payments. Sample datasets are marked; uploaded material must be yours or properly licensed.',
}
const KO_MAINNET_SENTENCES = {
  'What works in this devnet release?': '지금 메인넷에서 무엇을 할 수 있나요?',
  'Sign in with any Solana wallet or a test account, get free test USDC, USDT and SOL, publish an encrypted contribution, buy or license experiences, fund a company task, submit work, approve it and see the payout on Solana Explorer. Test tokens have no monetary value; mainnet follows a security review.':
    '솔라나 지갑으로 로그인해 SOL 가격의 암호화된 자료를 올리고, 경험 자료를 구매·라이선스하고, USDC·USDT·SOL로 기업 과제를 예치하고, 작업을 제출·승인한 뒤 Solana Explorer에서 지급 내역을 확인할 수 있습니다. 자료·과제별 한도가 있는 베타이며, 무료 테스트 토큰은 devnet.experloom.com 데모에서 쓸 수 있습니다.',
  'Buyers pay for relevant, usable contributions. Uploading alone does not earn a reward. Sample briefs use test USDC; community tasks open after their budgets are funded.':
    '구매자는 쓸모 있는 기여에 대가를 지불합니다. 업로드만으로는 보상이 없습니다. 샘플 과제는 예시이며, 실제 과제는 예산이 온체인에 예치된 뒤 열립니다.',
  'SOLANA DEVNET': '솔라나 메인넷 · 베타',
  'Manage test wallet': '지갑 관리',
  'Real test transactions. No real-money payments.': '솔라나 메인넷 실제 결제 (베타)',
  'Devnet test USDC, USDT and SOL have no monetary value. Uploaded files are encrypted on IPFS; access follows the agreed license.':
    '실제 SOL·USDC·USDT로 결제하며 되돌릴 수 없습니다. 베타 기간에는 자료·과제별 한도가 있습니다. 업로드 파일은 IPFS에 암호화되어 저장되고, 접근은 합의된 라이선스를 따릅니다.',
  'Your Solana devnet wallet': '내 솔라나 지갑',
  'SOL · USDC · USDT · DEVNET': 'SOL · USDC · USDT',
  'Test tokens only. No monetary value.':
    '솔라나 메인넷의 실제 자산입니다. Experloom은 키를 보관하지 않습니다.',
  'Phantom: enable Testnet Mode in Settings, then select Solana Devnet. MetaMask: use an up-to-date Chrome extension with a Solana account; this app requests devnet permission.':
    'Phantom, Solflare, Backpack은 데스크톱과 모바일에서 모두 사용할 수 있습니다. MetaMask는 최신 Chrome 확장 프로그램의 솔라나 계정을 사용하세요.',
  'Click Get test USDC, USDT & SOL after signing in. The site pays every network fee, so you never need SOL for fees. If a test token is hidden in your wallet, verify your balance on Solana Explorer.':
    '네트워크 수수료는 사이트가 대신 내므로 수수료용 SOL은 필요 없습니다. 구매에는 SOL이, 과제 예치에는 선택한 USDC·USDT·SOL이 필요합니다.',
  'On mobile, open this site inside Phantom. MetaMask’s mobile app does not support this Solana devnet demo; the browser test accounts also work on phones.':
    '모바일에서는 Phantom·Solflare·Backpack 앱 안의 브라우저로 열거나, 솔라나 dApp 스토어의 Experloom 앱을 사용하세요.',
}
export function mainnetText(source, result, korean) {
  if (!MAINNET || typeof result !== 'string') return result
  const key = source.replace(/\s+/g, ' ').trim()
  const whole = (korean ? KO_MAINNET_SENTENCES : MAINNET_SENTENCES)[key]
  if (whole) return whole
  if (/devnet demo|데브넷 데모|devnet\.experloom/i.test(result)) return result
  let out = result
    .replace(/SOLANA DEVNET/g, 'SOLANA')
    .replace(/Solana devnet/gi, 'Solana')
    .replace(/\bdevnet (SOL|USDC|USDT)\b/gi, '$1')
    .replace(/솔라나 데브넷/g, '솔라나')
    .replace(/데브넷 ?/g, '')
    .replace(/\s*[·/]\s*DEVNET\b/g, '')
    .replace(/\bDEVNET\b ?/g, '')
    .replace(/\b[Dd]evnet ([a-z])/g, (m, c) => (m[0] === 'D' ? c.toUpperCase() : c))
    .replace(/ ?· ?devnet\b/g, '')
  return out
}
