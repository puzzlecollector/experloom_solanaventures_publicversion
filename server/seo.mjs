// Server-side SEO / AEO for the self-hosted (Node) deployment.
// Crawlers and AI answer engines often do not execute JavaScript, so every HTML
// response gets route-specific <title>, description, canonical + hreflang,
// Open Graph / Twitter tags, JSON-LD, and a crawlable text summary of the page.
// Also serves robots.txt, sitemap.xml, llms.txt and the web manifest.

const SITE = 'Experloom'
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// [path]: { en: [title, description, summary paragraphs[]], ko: [...] }
const PAGES = {
  '/': {
    en: ['Experloom — Sell your experience to AI teams, get paid on Solana',
      'Experloom is a human-data marketplace on Solana. Robotics and AI teams post paid data tasks in USDC, USDT or SOL; people sell and license their own experience data as on-chain assets with creator royalties.',
      ['Experloom connects people who have real-world experience with the AI and robotics teams that need it.',
        'Two ways to earn: complete paid tasks posted by companies (rewards held in on-chain escrow and paid in USDC, USDT or SOL), or list your own experience data for sale and license (priced in SOL, with creator royalties on every resale).',
        'Your files are encrypted and stored on IPFS. Only buyers holding a valid on-chain license can decrypt them. Network fees are sponsored, so you never need SOL just to use the app.']],
    ko: ['Experloom — 내 경험을 AI 기업에 판매하고 솔라나로 정산받기',
      'Experloom은 솔라나 기반 휴먼 데이터 마켓입니다. 로보틱스·AI 기업은 USDC·USDT·SOL로 유료 데이터 과제를 올리고, 개인은 자신의 경험 데이터를 온체인 자산으로 판매·라이선스하며 로열티를 받습니다.',
      ['Experloom은 실제 경험을 가진 사람과, 그 데이터가 필요한 AI·로보틱스 기업을 연결합니다.',
        '수익을 얻는 방법은 두 가지입니다. 기업이 올린 유료 과제를 수행하거나(보상은 온체인 에스크로에 예치되어 USDC·USDT·SOL로 지급), 내 경험 데이터를 직접 판매·라이선스할 수 있습니다(SOL 가격, 재판매 시 창작자 로열티).',
        '파일은 암호화되어 IPFS에 저장되며, 온체인 라이선스를 가진 구매자만 열람할 수 있습니다. 네트워크 수수료는 플랫폼이 대신 내므로 SOL이 없어도 이용할 수 있습니다.']],
  },
  '/explore': {
    en: ['Buy human experience data — Experloom marketplace', 'Browse and license human-origin experience data: egocentric video, physical skills, voice and expert knowledge. Pay in SOL; ownership and licenses are recorded on Solana.',
      ['Every listing is created by a real person and records its original source on-chain.', 'Choose a license tier (view, commercial or AI training) or buy ownership outright. Creators keep a royalty on resales.']],
    ko: ['경험 데이터 구매 — Experloom 마켓', '1인칭 영상, 신체 기술, 음성, 전문 지식 등 사람이 만든 경험 데이터를 둘러보고 라이선스하세요. SOL로 결제하고, 소유권과 라이선스는 솔라나에 기록됩니다.',
      ['모든 자료는 실제 사람이 만들었으며 최초 제공자가 온체인에 기록됩니다.', '열람·상업·AI 학습 라이선스 중 선택하거나 소유권 자체를 구매할 수 있고, 재판매 시 창작자는 로열티를 받습니다.']],
  },
  '/requests': {
    en: ['Paid data tasks for robotics & AI — Experloom', 'Find paid tasks from robotics and AI teams. Rewards are locked in on-chain escrow and paid in USDC, USDT or SOL when your submission is approved.',
      ['Companies fund each task up front, so rewards are guaranteed by the Experloom program on Solana.', 'Typical tasks: egocentric action video for robot learning, household manipulation, driving footage, voice samples.']],
    ko: ['로보틱스·AI 유료 데이터 과제 — Experloom', '로보틱스·AI 기업의 유료 과제를 찾아보세요. 보상은 온체인 에스크로에 예치되며, 제출물이 승인되면 USDC·USDT·SOL로 지급됩니다.',
      ['기업은 과제 예산을 미리 예치하므로, 보상 지급은 솔라나의 Experloom 프로그램이 보장합니다.', '대표 과제: 로봇 학습용 1인칭 행동 영상, 가사 조작 작업, 주행 영상, 음성 샘플.']],
  },
  '/companies': {
    en: ['For AI & robotics teams: source human data — Experloom', 'Post funded data-collection tasks or license existing human experience data. Pay in USDC, USDT or SOL with escrow, consent and licensing enforced on-chain.',
      ['Create a task, set the reward and number of submissions, and fund it into on-chain escrow.', 'Review submissions; approved contributors are paid automatically. Every dataset carries contributor consent and a license record.']],
    ko: ['AI·로보틱스 기업용: 휴먼 데이터 수집 — Experloom', '예산을 예치한 데이터 수집 과제를 올리거나, 기존 경험 데이터를 라이선스하세요. USDC·USDT·SOL 결제, 에스크로·동의·라이선스가 온체인에서 집행됩니다.',
      ['과제를 만들고 보상과 모집 인원을 정한 뒤 온체인 에스크로에 예치합니다.', '제출물을 검토하면 승인된 참여자에게 자동 지급됩니다. 모든 데이터에는 제공자 동의와 라이선스 기록이 남습니다.']],
  },
  '/contribute': {
    en: ['Sell your experience data — Experloom', 'Turn what you know and do into a sellable data asset. Upload, set your SOL price, license terms and royalty; files are encrypted on IPFS.', ['You decide the price, the allowed uses and the royalty. Sales are paid directly to your Solana wallet.']],
    ko: ['내 경험 데이터 판매하기 — Experloom', '내가 아는 것과 할 수 있는 것을 판매 가능한 데이터 자산으로 만드세요. 업로드 후 SOL 가격, 라이선스 조건, 로열티를 정하면 파일은 IPFS에 암호화 저장됩니다.', ['가격, 허용 용도, 로열티는 직접 정합니다. 판매 대금은 내 솔라나 지갑으로 바로 지급됩니다.']],
  },
  '/use-cases': {
    en: ['What human experience can teach AI — Experloom use cases', 'Robotics, autonomous driving, voice AI and wearables: how human experience data trains better models.', []],
    ko: ['사람의 경험으로 AI가 배울 수 있는 것 — Experloom 활용 사례', '로보틱스, 자율주행, 음성 AI, 웨어러블까지. 사람의 경험 데이터가 더 나은 모델을 만드는 방법.', []],
  },
  '/experience-model': {
    en: ['The Experience Model — Experloom', 'How situations, perspective, action and outcome form the human experience that AI models learn from.', []],
    ko: ['경험 모델 — Experloom', '상황, 관점, 행동, 결과가 어떻게 AI가 배우는 사람의 경험을 이루는지 설명합니다.', []],
  },
  '/protocol': {
    en: ['How Experloom works on Solana — protocol', 'The Experloom Solana program: task escrow, experience ownership, licenses, creator royalties, SOL/USDC/USDT payments and encrypted IPFS content.', []],
    ko: ['Experloom 프로토콜 — 솔라나에서 작동하는 방식', 'Experloom 솔라나 프로그램: 과제 에스크로, 경험 소유권, 라이선스, 창작자 로열티, SOL·USDC·USDT 결제, 암호화 IPFS 콘텐츠.', []],
  },
  '/about': {
    en: ['About Experloom — Human intelligence. Human ownership.', 'AI learned from us. Experloom returns value to the people whose experience trains it.', []],
    ko: ['Experloom 소개 — 사람의 지능, 사람의 소유권', 'AI는 우리에게서 배웠습니다. Experloom은 그 가치를 경험의 주인에게 돌려줍니다.', []],
  },
  '/workspace': { en: ['Your workspace — Experloom', 'Manage your listings, tasks, earnings and wallet.', []], ko: ['나의 작업실 — Experloom', '내 자료, 과제, 수익, 지갑을 관리합니다.', []], noindex: true },
  '/privacy': { en: ['Privacy Policy — Experloom', 'What Experloom collects, why, and your choices. Non-custodial: we never hold your keys or funds.', []], ko: ['개인정보처리방침 — Experloom', 'Experloom이 데이터와 동의를 다루는 방식.', []] },
  '/app': { en: ['Get the app — Experloom', 'Experloom for Solana phones: sell experiences and approve payments with Mobile Wallet Adapter. Live on the Solana dApp Store; Google Play and App Store coming soon.', []], ko: ['앱 받기 — Experloom', '솔라나 폰용 Experloom 앱. 솔라나 dApp 스토어 출시, 구글 플레이·앱 스토어는 준비 중.', []] },
  '/terms': { en: ['Terms of Use — Experloom', 'Terms for using the Experloom marketplace: payments, fees, licenses, ownership and acceptable use.', []], ko: ['이용 약관 — Experloom', '소유권, 라이선스, 접근 조건.', []] },
}
const SITEMAP_PATHS = ['/', '/explore', '/requests', '/companies', '/contribute', '/use-cases', '/experience-model', '/protocol', '/about', '/privacy', '/terms', '/app']

const FAQ_LIVE = { en: ['Is it live on mainnet?', 'Yes — Experloom runs on Solana mainnet in beta, with per-listing and per-task limits. A devnet demo with free test tokens is at devnet.experloom.com.'], ko: ['메인넷에서 운영 중인가요?', '네. Experloom은 솔라나 메인넷에서 베타로 운영 중이며 자료·과제별 한도가 있습니다. 무료 테스트 토큰으로 체험하려면 devnet.experloom.com을 이용하세요.'] }
const FAQ = {
  en: [
    ['What is Experloom?', 'A human-data marketplace on Solana where AI and robotics teams buy human experience data and post paid data tasks, and people get paid for their experience.'],
    ['How do I get paid?', 'Complete a company task (paid in USDC, USDT or SOL from on-chain escrow) or sell and license your own experience data (paid in SOL). Payments go directly to your Solana wallet.'],
    ['Do I need SOL or a crypto wallet?', 'No SOL is needed for fees — the platform sponsors them. Sign in with any Solana wallet (Phantom, Solflare, Backpack, MetaMask) or with email, which creates a wallet for you.'],
    ['Who can see my data?', 'Files are encrypted before being stored on IPFS. Only buyers with a valid on-chain license can decrypt them, and only for the uses you allowed.'],
    ['Is it live on mainnet?', 'Experloom currently runs on Solana devnet with test tokens; mainnet launch follows a security review.'],
  ],
  ko: [
    ['Experloom은 무엇인가요?', 'AI·로보틱스 기업이 사람의 경험 데이터를 구매하고 유료 데이터 과제를 올리며, 개인은 자신의 경험으로 수익을 얻는 솔라나 기반 휴먼 데이터 마켓입니다.'],
    ['어떻게 돈을 받나요?', '기업 과제를 수행하면 온체인 에스크로에서 USDC·USDT·SOL로, 내 경험 데이터를 판매·라이선스하면 SOL로 받습니다. 대금은 내 솔라나 지갑으로 바로 들어옵니다.'],
    ['SOL이나 지갑이 꼭 필요한가요?', '수수료용 SOL은 필요 없습니다(플랫폼이 대납). Phantom, Solflare, Backpack, MetaMask 등 모든 솔라나 지갑이나 이메일로 로그인할 수 있으며, 이메일 로그인 시 지갑이 자동 생성됩니다.'],
    ['내 데이터는 누가 볼 수 있나요?', '파일은 암호화된 뒤 IPFS에 저장됩니다. 유효한 온체인 라이선스를 가진 구매자만, 허용한 용도로만 열람할 수 있습니다.'],
    ['메인넷에서 운영 중인가요?', '현재는 테스트 토큰을 쓰는 솔라나 데브넷에서 운영 중이며, 보안 점검 후 메인넷으로 출시합니다.'],
  ],
}

function pageFor(pathname) {
  const ko = pathname === '/ko' || pathname.startsWith('/ko/')
  const path = (ko ? pathname.slice(3) : pathname).replace(/\/+$/, '') || '/'
  const base = '/' + (path.split('/')[1] || '')
  return { ko, path, page: PAGES[path] || PAGES[base] || null, base }
}

async function experienceMeta(env, id, ko) {
  try {
    const asset = await env.DB.prepare('SELECT data, price_units FROM assets WHERE id=? AND paused=0').bind(id).first()
    if (!asset) return null
    const data = JSON.parse(asset.data || '{}')
    const title = String(data.title || 'Human experience').slice(0, 90)
    const desc = String(data.description || '').replace(/\s+/g, ' ').slice(0, 220)
    return { title: `${title} — Experloom`, desc: desc || (ko ? '사람이 만든 경험 데이터. Experloom에서 라이선스하세요.' : 'Human-origin experience data, licensable on Experloom.'), name: title, category: data.category || '' }
  } catch { return null }
}

export async function renderHTML(template, url, env) {
  const mainnet = env.SOLANA_NETWORK === 'mainnet'
  // The devnet demo host points search engines at the main site and stays out of the index.
  const origin = env.CANONICAL_ORIGIN || url.origin
  const { ko, path, page, base } = pageFor(url.pathname)
  const lang = ko ? 'ko' : 'en'
  let [title, desc, summary] = page ? page[lang] : [`${SITE}`, PAGES['/'][lang][1], []]
  let notFound = !page && path !== '/', noindex = !!page?.noindex, extraLd = []
  if (base === '/experience' && path.split('/')[2]) {
    const meta = await experienceMeta(env, decodeURIComponent(path.split('/')[2]), ko)
    if (meta) {
      title = meta.title; desc = meta.desc; summary = [meta.desc]; notFound = false
      extraLd.push({ '@context': 'https://schema.org', '@type': 'Dataset', name: meta.name, description: meta.desc, url: origin + url.pathname, creator: { '@type': 'Person', name: 'Experloom contributor' }, isAccessibleForFree: false, keywords: meta.category })
    } else { title = ko ? '자료를 찾을 수 없습니다 — Experloom' : 'Experience not found — Experloom'; notFound = true }
  }
  if (notFound || env.SEO_NOINDEX === 'true') noindex = true
  const canonicalPath = path === '/' ? '/' : path
  const enURL = origin + canonicalPath, koURL = origin + '/ko' + (path === '/' ? '/' : path)
  const image = `${origin}/media/experloom-share-${lang}.jpg`
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Organization', name: SITE, url: origin, logo: origin + '/favicon.svg', sameAs: [] },
    { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE, url: origin, inLanguage: ['en', 'ko'] },
    { '@context': 'https://schema.org', '@type': 'WebApplication', name: SITE, url: origin, applicationCategory: 'BusinessApplication', operatingSystem: 'Web, Android', description: PAGES['/'][lang][1], offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } },
    ...extraLd,
  ]
  const faqList = mainnet ? FAQ[lang].map(([q, a], i) => (i === FAQ[lang].length - 1 ? FAQ_LIVE[lang] : [q, a])) : FAQ[lang]
  if (path === '/' || path === '/protocol') ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqList.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })
  const head = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(desc)}" />`,
    noindex ? '<meta name="robots" content="noindex, follow" />' : '<meta name="robots" content="index, follow, max-image-preview:large" />',
    `<link rel="canonical" href="${esc(ko ? koURL : enURL)}" />`,
    `<link rel="alternate" hreflang="en" href="${esc(enURL)}" />`,
    `<link rel="alternate" hreflang="ko" href="${esc(koURL)}" />`,
    `<link rel="alternate" hreflang="x-default" href="${esc(enURL)}" />`,
    `<meta property="og:site_name" content="${SITE}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="${ko ? 'ko_KR' : 'en_US'}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(desc)}" />`,
    `<meta property="og:url" content="${esc(ko ? koURL : enURL)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    '<meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(desc)}" />`,
    `<meta name="twitter:image" content="${esc(image)}" />`,
    '<link rel="manifest" href="/manifest.webmanifest" />',
    '<link rel="apple-touch-icon" href="/icons/icon-192.png" />',
    '<meta name="mobile-web-app-capable" content="yes" />',
    '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />',
    `<script>window.__EXPERLOOM_NETWORK=${JSON.stringify(mainnet ? 'mainnet' : 'devnet')}</script>`,
    ...ld.map((item) => `<script type="application/ld+json">${JSON.stringify(item).replace(/</g, '\\u003c')}</script>`),
  ].join('\n    ')
  const faq = path === '/' ? `<h2>${ko ? '자주 묻는 질문' : 'Frequently asked questions'}</h2>${faqList.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}` : ''
  const nav = SITEMAP_PATHS.slice(0, 8).map((p) => `<a href="${ko ? '/ko' + (p === '/' ? '/' : p) : p}">${esc((PAGES[p][lang][0] || '').split(' — ')[0])}</a>`).join(' · ')
  // Crawlable summary: visible to bots and screen readers before the app mounts; React replaces #root's content.
  const body = `<div id="root"><main class="seo-prerender"><h1>${esc(path === '/' ? title.split(' — ')[1] || title : title.split(' — ')[0])}</h1><p>${esc(desc)}</p>${summary.map((s) => `<p>${esc(s)}</p>`).join('')}${faq}<nav>${nav}</nav></main></div>`
  return template
    .replace(/<html lang="[^"]*">/, `<html lang="${lang}">`)
    .replace(/\s*<meta\s+name="description"[\s\S]*?\/>/, '')
    .replace(/\s*<meta\s+property="og:[^"]+"[\s\S]*?\/>/g, '')
    .replace(/<title>[\s\S]*?<\/title>/, head)
    .replace('<div id="root"></div>', body)
}

export function robots(origin) {
  return `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /workspace\nDisallow: /ko/workspace\n\n# AI answer engines are welcome to read public pages\nUser-agent: GPTBot\nAllow: /\nUser-agent: OAI-SearchBot\nAllow: /\nUser-agent: ClaudeBot\nAllow: /\nUser-agent: PerplexityBot\nAllow: /\nUser-agent: Google-Extended\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`
}

export async function sitemap(origin, env) {
  const today = new Date().toISOString().slice(0, 10)
  const entry = (p, priority) => {
    const en = origin + p, ko = origin + '/ko' + (p === '/' ? '/' : p)
    const alt = `<xhtml:link rel="alternate" hreflang="en" href="${en}"/><xhtml:link rel="alternate" hreflang="ko" href="${ko}"/>`
    return `<url><loc>${en}</loc><lastmod>${today}</lastmod><priority>${priority}</priority>${alt}</url><url><loc>${ko}</loc><lastmod>${today}</lastmod><priority>${priority}</priority>${alt}</url>`
  }
  let urls = SITEMAP_PATHS.map((p) => entry(p, p === '/' ? '1.0' : '0.8'))
  try {
    const { results } = await env.DB.prepare('SELECT id FROM assets WHERE paused=0 ORDER BY created_at DESC LIMIT 2000').all()
    urls = urls.concat(results.map((r) => entry('/experience/' + encodeURIComponent(r.id), '0.6')))
  } catch {}
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls.join('')}</urlset>\n`
}

export function llms(origin) {
  const q = FAQ.en.map(([a, b]) => `- **${a}** ${b}`).join('\n')
  return `# Experloom\n\n> Human-data marketplace on Solana. AI and robotics teams buy human experience data and post paid data-collection tasks; people sell and license their own experience (egocentric video, physical skills, voice, expert knowledge) and get paid in SOL, USDC or USDT.\n\n## Key facts\n- Network: Solana (currently devnet; mainnet after security review). On-chain program handles task escrow, experience ownership, licenses (view / commercial / AI training) and creator royalties.\n- Payments: company tasks in USDC, USDT or SOL (company chooses); experience sales in SOL. Platform fee 10%. Network fees are sponsored by the platform.\n- Storage: files encrypted, stored on IPFS; decryption only for valid license holders.\n- Sign-in: any Solana wallet (Phantom, Solflare, Backpack, MetaMask, Mobile Wallet Adapter on Android) or email with an auto-created wallet.\n- Languages: English (${origin}/) and Korean (${origin}/ko/).\n\n## Pages\n- [Home](${origin}/): overview and two ways to earn\n- [Buy experience data](${origin}/explore)\n- [Paid data tasks](${origin}/requests)\n- [For AI & robotics teams](${origin}/companies)\n- [Sell your experience](${origin}/contribute)\n- [Use cases](${origin}/use-cases)\n- [Protocol](${origin}/protocol): how the Solana program works\n\n## FAQ\n${q}\n`
}

export function manifest() {
  return JSON.stringify({
    name: 'Experloom', short_name: 'Experloom', description: 'Sell your experience to AI teams. Get paid on Solana.',
    start_url: '/', scope: '/', display: 'standalone', background_color: '#0b0e0c', theme_color: '#0b0e0c',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
  })
}
