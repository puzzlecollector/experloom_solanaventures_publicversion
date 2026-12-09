// Self-hosted runtime (AWS / any Linux box) for the same backend that runs on Cloudflare Pages.
//  - /api/*  → backend/index.mjs handleRequest (unchanged code path)
//  - D1      → a local SQLite file with the same prepare/bind/first/all/run/batch API
//  - static  → dist/ with SPA fallback (same behaviour as Pages)
// Usage: node server/node-server.mjs  [env: ENV_FILE=.dev.vars, DB_PATH=data/experloom.sqlite, PORT=8788, HOST=127.0.0.1]
// Put it behind nginx (TLS). nginx must pass X-Forwarded-Proto and Host so cookies/origin checks see the public URL.
import { createServer } from 'node:http'
import { readFileSync, readdirSync, existsSync, mkdirSync, statSync, createReadStream } from 'node:fs'
import { dirname, join, extname, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { Readable } from 'node:stream'
import { handleRequest } from '../backend/index.mjs'
import { renderHTML, robots, sitemap, llms, manifest } from './seo.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')

import { loadEnv, openDatabase } from './runtime.mjs'
const env = loadEnv()
env.DB = openDatabase(process.env.DB_PATH || join(root, 'data', 'experloom.sqlite'))

// ---------- static files ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.mp3': 'audio/mpeg', '.pdf': 'application/pdf' }
let template = null
const indexHTML = () => (template ??= readFileSync(join(dist, 'index.html'), 'utf8'))
function sendText(req, res, type, body, cache = 'public, max-age=3600') {
  res.writeHead(200, { 'content-type': type, 'cache-control': cache, 'x-content-type-options': 'nosniff' })
  res.end(req.method === 'HEAD' ? undefined : body)
}
async function serveSEO(req, res, url) {
  const p = url.pathname
  if (p === '/robots.txt') return sendText(req, res, 'text/plain; charset=utf-8', robots(url.origin)), true
  if (p === '/sitemap.xml') return sendText(req, res, 'application/xml; charset=utf-8', await sitemap(url.origin, env)), true
  if (p === '/llms.txt') return sendText(req, res, 'text/plain; charset=utf-8', llms(url.origin)), true
  if (p === '/manifest.webmanifest') return sendText(req, res, 'application/manifest+json', manifest(), 'public, max-age=86400'), true
  return false
}
async function serveApp(req, res, url) {
  try {
    const html = await renderHTML(indexHTML(), url, env)
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' })
    res.end(req.method === 'HEAD' ? undefined : html)
  } catch (error) {
    console.error('render failed', url.pathname, error)
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' })
    res.end(indexHTML())
  }
}
function serveStatic(req, res, pathname, url) {
  let file = normalize(join(dist, decodeURIComponent(pathname)))
  if (!file.startsWith(dist)) { res.writeHead(400).end(); return }
  if (!existsSync(file) || statSync(file).isDirectory()) {
    return serveApp(req, res, url) // SPA routes (incl. /ko/*) get server-rendered SEO head
  }
  if (file === join(dist, 'index.html')) return serveApp(req, res, url)
  const type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream'
  const immutable = file.includes(`${join(dist, 'assets')}`)
  res.writeHead(200, { 'content-type': type, 'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache', 'x-content-type-options': 'nosniff' })
  if (req.method === 'HEAD') return res.end()
  createReadStream(file).pipe(res)
}

// ---------- server ----------
const server = createServer(async (req, res) => {
  const proto = (req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim()
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost'
  const url = new URL(req.url, `${proto}://${host}`)
  if (!url.pathname.startsWith('/api/') && url.pathname !== '/api') {
    if (await serveSEO(req, res, url)) return
    return serveStatic(req, res, url.pathname, url)
  }
  try {
    const headers = new Headers()
    for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v)
    // Rate limits key on cf-connecting-ip (Cloudflare). Behind nginx, use the client IP nginx saw.
    headers.delete('cf-connecting-ip')
    headers.set('cf-connecting-ip', req.headers['x-real-ip'] || req.socket.remoteAddress || 'local')
    const hasBody = !['GET', 'HEAD'].includes(req.method)
    const request = new Request(url, { method: req.method, headers, body: hasBody ? Readable.toWeb(req) : undefined, duplex: hasBody ? 'half' : undefined })
    const response = await handleRequest(request, env, { waitUntil: (p) => Promise.resolve(p).catch(() => {}) })
    const out = {}
    response.headers.forEach((v, k) => { if (k !== 'set-cookie') out[k] = v })
    const cookies = response.headers.getSetCookie?.() || []
    if (cookies.length) out['set-cookie'] = cookies
    res.writeHead(response.status, out)
    if (response.body) Readable.fromWeb(response.body).pipe(res)
    else res.end()
  } catch (error) {
    console.error('request failed', url.pathname, error)
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ error: 'Internal error' }))
  }
})
const port = Number(process.env.PORT || 8788), hostname = process.env.HOST || '127.0.0.1'
server.listen(port, hostname, () => console.log(`Experloom on http://${hostname}:${port} · program ${env.EXPERLOOM_PROGRAM_ID || 'off'} · ipfs ${env.PINATA_JWT ? 'on' : 'off'}`))
