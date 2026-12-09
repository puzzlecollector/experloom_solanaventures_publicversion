import fs from 'node:fs'
import path from 'node:path'

const origin = 'https://experloom-v5.pages.dev'
const original = fs.readFileSync('dist/index.html', 'utf8')
const koreanTitle = 'Experloom — 당신의 경험이 AI의 미래가 됩니다.'
const koreanDescription =
  '지식, 전문성, 삶의 경험을 당신의 자산으로. AI 팀은 필요한 자료를 구매하고, 제공자는 LIVD로 보상받는 지식 마켓을 만나세요.'
const routes = [
  '',
  'explore',
  'use-cases',
  'requests',
  'companies',
  'contribute',
  'protocol',
  'about',
  'experience-model',
  'privacy',
  'terms',
  'workspace',
  'workspace/ownership',
  'workspace/contributions',
  'workspace/library',
  'workspace/saved',
  'workspace/requests',
  'workspace/settings',
]

function socialMarkup(route, korean) {
  const suffix = route ? `/${route}` : '/'
  const canonical = origin + (korean ? '/ko' : '') + suffix
  return `
    <link rel="canonical" href="${canonical}" />
    <link rel="alternate" hreflang="en" href="${origin}${suffix}" />
    <link rel="alternate" hreflang="ko" href="${origin}/ko${suffix}" />
    <link rel="alternate" hreflang="x-default" href="${origin}${suffix}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:locale" content="${korean ? 'ko_KR' : 'en_US'}" />
    <meta property="og:locale:alternate" content="${korean ? 'en_US' : 'ko_KR'}" />
    <meta property="og:site_name" content="Experloom" />
    <meta property="og:image" content="${origin}/media/experloom-share-${korean ? 'ko' : 'en'}.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${korean ? '당신의 경험이 AI의 미래가 됩니다. Experloom.' : 'You lived it. AI needs it. Experloom.'}" />
    <meta name="twitter:card" content="summary_large_image" />`
}

fs.writeFileSync(
  'dist/index.html',
  original.replace('</head>', socialMarkup('', false) + '\n  </head>'),
)
for (const route of routes) {
  const destination = path.join('dist', 'ko', route)
  fs.mkdirSync(destination, { recursive: true })
  const html = original
    .replace('<html lang="en">', '<html lang="ko">')
    .replace(/<title>[^<]*<\/title>/, `<title>${koreanTitle}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*("\s*\/?>)/, `$1${koreanDescription}$2`)
    .replace(/(<meta\s+property="og:title"\s+content=")[^"]*("\s*\/?>)/, `$1${koreanTitle}$2`)
    .replace(
      /(<meta\s+property="og:description"\s+content=")[^"]*("\s*\/?>)/,
      `$1${koreanDescription}$2`,
    )
    .replace('</head>', socialMarkup(route, true) + '\n  </head>')
  fs.writeFileSync(path.join(destination, 'index.html'), html)
}
console.log(`Created ${routes.length} Korean static entries with Korean sharing metadata.`)
