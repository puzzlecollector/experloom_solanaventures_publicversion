import fs from 'node:fs'
const files = ['src/pages/Contribute.jsx','src/pages/Explore.jsx','src/pages/ExperienceDetail.jsx','src/pages/Information.jsx','src/pages/Home.jsx','src/data.js','src/marketplace/CreateTask.jsx','src/marketplace/TaskDetail.jsx','src/marketplace/Company.jsx','src/v5/DemandBoard.jsx']
const entries = [
  ['” is now in your local exchange.', '” is now in the shared marketplace.', '” 경험을 공유 마켓에 게시했습니다.'],
  ['Published locally','Published on Experloom','Experloom에 게시됨'],
  ['Files stay in this browser in this preview.','Files are encrypted before upload to IPFS.','파일을 암호화한 뒤 IPFS에 업로드합니다.'],
  ['100 MB per file · 250 MB total · Up to 20 files','25 MB per file · 50 MB total · Up to 5 files','파일당 25 MB · 총 50 MB · 최대 5개 파일'],
  [' MB · Saved locally',' MB · Encrypted on IPFS',' MB · IPFS에 암호화하여 저장됨'],
  [' local file',' uploaded file','개 업로드 파일'],
  ['This preview uses an illustrative 90/10 split. No real money changes hands.','The creator receives 100% of the price. Platform fee: 0%. Test LIVD has no monetary value.','기여자가 가격의 100%를 받습니다. 플랫폼 수수료는 0%이며, 테스트 LIVD에는 금전적 가치가 없습니다.'],
  ['Your proposed share','Your share on devnet','데브넷에서 받는 보상'],
  ['One-time preview purchase','One-time devnet purchase','데브넷 일회성 구매'],
  ['These example collections show what the exchange can become. Names, volumes, and prices are illustrative; your own contributions are saved locally.','Sample collections contain actual downloadable synthetic files. Community contributions are stored in the shared service; review the source and permitted use before buying.','샘플 모음에는 실제로 내려받을 수 있는 합성 파일이 있습니다. 이용자의 기여는 공유 서비스에 저장됩니다. 구매 전에 출처와 허용된 이용 범위를 확인하세요.'],
  ['Contributors describe what they know, provide the context behind it, and choose a license. Buyers find relevant contributions and agree to permitted uses. The proposed economic model returns 90% of a license payment to the contributor and 0% to the platform; those rates are illustrative and still subject to validation.','Contributors share knowledge with context and choose its permitted uses. Buyers purchase the relevant rights with LIVD on Solana devnet. The seller receives the full listed price; this release charges no platform fee.','기여자는 맥락을 담아 지식을 나누고 허용할 이용 범위를 정합니다. 구매자는 솔라나 데브넷에서 LIVD로 해당 권리를 구매합니다. 이번 버전에서는 판매자가 표시 가격 전액을 받고 플랫폼 수수료는 없습니다.'],
  ['The proposed primary-sale split gives 90% of the price to the contributor and 0% to the platform. The checkout and creator workspace simulate this arrangement with demo LIVD. These demo tokens have no monetary value, and no funds are reserved or transferred on any network. Secondary-sale royalties and live exchange economics have not been finalized.','The seller receives 100% of each listed devnet price. Task rewards come from a budget deposited into a backend-managed wallet and are sent after company approval. Transfers are real Solana devnet transactions; test LIVD has no monetary value. Mainnet fees and commercial economics remain undecided.','판매자는 표시한 데브넷 가격의 100%를 받습니다. 의뢰 보상은 서버가 관리하는 지갑에 예치한 예산에서 기업 승인 후 지급됩니다. 실제 솔라나 데브넷 거래가 발생하지만 테스트 LIVD에는 금전적 가치가 없습니다. 메인넷 수수료와 상업 운영 방식은 아직 결정되지 않았습니다.'],
  ['This is a fully interactive local preview. Listings and requests supplied with the app are illustrative. Your uploads, purchases, balances, and license receipts stay in this browser. No real payments, uploads to an AI company, wallet signatures, or blockchain transactions occur.','This is a working Solana devnet marketplace with wallet authentication, shared accounts, encrypted IPFS files and verified test-token payments. Sample accounts and datasets are fictional. There is no mainnet token or real-money payment.','지갑 서명 로그인, 공유 계정, 암호화된 IPFS 파일, 검증된 테스트 토큰 결제를 갖춘 솔라나 데브넷 마켓입니다. 샘플 계정과 데이터는 가상입니다. 메인넷 토큰이나 실제 돈을 사용하는 결제는 없습니다.'],
  ['The intended protocol records contribution references, license agreements, and payment splits on a shared ledger so independent participants can transact without one marketplace controlling the records. Private source material stays off-chain. A ledger does not prove legal ownership by itself or prevent someone from copying exported data. This preview simulates that flow locally.','Solana verifies token payments and signed commitments to the agreed terms. Encrypted files stay on IPFS. The current backend manages rights and task escrow; a fully decentralized registry would require an additional program. A transaction does not prove copyright or prevent copying downloaded files.','솔라나는 토큰 결제와 합의한 조건에 대한 서명을 검증합니다. 암호화된 파일은 IPFS에 저장됩니다. 현재는 서버가 권리와 의뢰 예치금을 관리하며, 완전히 탈중앙화된 권리 기록에는 별도 프로그램이 필요합니다. 거래 기록만으로 저작권을 증명하거나 받은 파일의 복사를 막을 수는 없습니다.'],
  ['This is a working frontend preview. LIVD payments, knowledge ownership transfers, IPFS access, and receipts are simulated locally. The planned protocol is Ethereum-compatible: the LIVD SPL Token token for settlement, an asset registry for ownership, and IPFS for content. A production chain has not been selected or deployed.','This release uses Solana devnet. LIVD payments are verified on the network, encrypted files are pinned to IPFS, and a shared backend records access and defined rights. Mainnet deployment is a separate future decision.','이번 버전은 솔라나 데브넷을 사용합니다. 네트워크에서 LIVD 결제를 검증하고, 파일을 암호화하여 IPFS에 저장하며, 공유 서버가 접근 권한과 정해진 권리를 기록합니다. 메인넷 배포는 별도로 결정할 향후 과제입니다.'],
  ['Is this live on Ethereum?','Which network does this use?','어떤 네트워크를 사용하나요?'],
  ['Confirm the published terms before reserving the demo budget.','Confirm the published terms before funding the task.','의뢰 예산을 예치하기 전에 공개할 조건을 확인하세요.'],
  ['Add demo LIVD to the company account before funding this task.','Get test LIVD in your company wallet before funding this task.','의뢰 예산을 예치하기 전에 기업 지갑에서 테스트 LIVD를 받으세요.'],
  ['Add demo company funds','Get 1,000 test LIVD','테스트 LIVD 1,000개 받기'],
  ['The full demo budget is reserved when published. Unused funds return to the company account when the task closes after pending reviews are resolved.','The full budget is sent to the backend-managed escrow wallet before publication. After outstanding reviews are resolved, closing the task sends its unused budget back to your wallet.','게시 전에 전체 예산을 서버가 관리하는 예치 지갑으로 보냅니다. 진행 중인 검토를 마친 뒤 의뢰를 종료하면 사용하지 않은 예산이 내 지갑으로 돌아옵니다.'],
  ['Available demo LIVD','Available test LIVD','사용 가능한 테스트 LIVD'],
  ['All demo task payouts','Your task payouts','내 의뢰 보상 지급액'],
  ['Contributor demo account','Contributor wallet','기여자 지갑'],
  ['Join with the contributor demo account. Your progress stays in your workspace.','Join with your contributor wallet. Your progress is saved in the shared workspace.','기여자 지갑으로 참여하세요. 진행 상황은 공유 작업 공간에 저장됩니다.'],
  ['For this demo, switch to the company view to accept the work, request changes, or reject it. No payout happens automatically.','Only the account that funded this task can review it. For your own test task, switch back to the AI team wallet to approve, request changes or reject.','이 의뢰의 예산을 예치한 계정만 검토할 수 있습니다. 직접 만든 테스트 의뢰라면 AI 팀 지갑으로 전환하여 승인, 수정 요청 또는 거절하세요.'],
  ['Task submissions are private to the demo review flow. They are not automatically listed for sale in the experience marketplace.','Submission files are encrypted on IPFS and available to the contributor and the task owner. They are not automatically listed for sale.','제출 파일은 IPFS에 암호화하여 저장되며 기여자와 의뢰 소유자가 이용할 수 있습니다. 마켓에 자동으로 판매 등록되지는 않습니다.'],
  ['Buyers pay for relevant, usable contributions. Uploading alone does not earn a reward. These briefs are local examples, not live offers.','Buyers pay for relevant, usable contributions. Uploading alone does not earn a reward. Sample briefs use test LIVD; community tasks open after their budgets are funded.','구매자는 수요에 맞고 활용할 수 있는 기여에 보상합니다. 업로드만으로 보상이 생기지는 않습니다. 샘플 의뢰는 테스트 LIVD를 사용하며, 이용자가 만든 의뢰는 예산을 예치한 뒤 열립니다.'],
]
const catalog = JSON.parse(fs.readFileSync('src/i18n/live.ko.json','utf8'))
for (const file of files) {
  let source = fs.readFileSync(file, 'utf8')
  for (const [previous,next] of entries) source = source.replaceAll(previous,next)
  if (file.endsWith('Contribute.jsx')) {
    source = source.replace('money((Number(form.price) || 0) * 0.9)', 'money(Number(form.price) || 0)').replace('money((Number(form.price) || 0) * 0.1)', 'money(0)').replace("tr('90%')", "tr('100%')")
  }
  fs.writeFileSync(file, source)
}
for (const [,next,korean] of entries) catalog[next.trim()] = korean
Object.assign(catalog, {
  'Sample company task':'샘플 기업 의뢰', 'Community devnet task':'커뮤니티 데브넷 의뢰', 'Devnet budget funded':'데브넷 예산 예치 완료',
  'Accepted · finalized payout':'승인됨 · 보상 지급 확정',
  'The reward moved from the funded task budget to your Solana devnet wallet. Your verified receipt is saved in your workspace.':'예치된 의뢰 예산에서 내 솔라나 데브넷 지갑으로 보상이 지급되었습니다. 검증된 영수증은 내 작업 공간에 저장됩니다.',
  'The network balance is temporarily unavailable. Payments are checked again before signing.':'현재 네트워크 잔액을 조회할 수 없습니다. 결제 서명 전에 잔액을 다시 확인합니다.',
  '{0}: exceeds 25 MB':'{0}: 25 MB를 초과했습니다', '{0} file encrypted and uploaded to IPFS':'파일 {0}개를 암호화하여 IPFS에 올렸습니다', '{0} files encrypted and uploaded to IPFS':'파일 {0}개를 암호화하여 IPFS에 올렸습니다',
  'Atlas AI · test team':'Atlas AI · 테스트 팀', 'Alex · test contributor':'Alex · 테스트 기여자',
  'Guest':'방문자', 'Synthetic sample data':'합성 샘플 데이터', 'Shared devnet marketplace':'공유 데브넷 마켓', 'Experience contributor':'경험 기여자',
  'Encrypted IPFS':'암호화된 IPFS 저장소', 'Service connecting':'서비스 연결 중', 'Needs funding':'예산 예치 필요',
  'purchase':'구매', 'fund-task':'의뢰 예산 예치', 'payout':'보상 지급', 'refund-task':'미사용 예산 환불', 'faucet':'테스트 토큰 받기', 'transfer':'토큰 전송', 'transfer-rights':'권리 이전',
  'Synthetic demonstration only; not a real human dataset.':'합성 시연 자료이며, 실제 사람에게서 수집한 데이터가 아닙니다.',
  'Acquire the defined asset rights and its registry record. Attribution and previously issued non-exclusive licenses remain. File access follows a finalized devnet payment.':'명시된 자산의 권리와 등록 기록을 취득합니다. 최초 기여자 정보와 기존 비독점적 이용 권리는 유지됩니다. 데브넷 결제가 최종 확정된 뒤 파일에 접근할 수 있습니다.',
  'This transaction expired. Please try again.':'거래 유효 시간이 지났습니다. 다시 시도하세요.',
  'Demo wallet setup is not ready yet.':'테스트 지갑 설정이 아직 완료되지 않았습니다.',
})
fs.writeFileSync('src/i18n/live.ko.json', JSON.stringify(catalog,null,2)+'\n')
console.log(`Updated live marketplace copy and ${entries.length} Korean passages.`)
