import { readFile } from 'node:fs/promises'
import path from 'node:path'
const configuration = await readFile(path.join(process.env.APPDATA, 'xdg.config/.wrangler/config/default.toml'), 'utf8')
const token = configuration.match(/^oauth_token\s*=\s*"([^"]+)"/m)?.[1]
if (!token) throw new Error('Wrangler login required.')
const result = await fetch('https://api.cloudflare.com/client/v4/accounts/4bef60037c0f64d8dfde9792bb2acc01/pages/projects/experloom-v5/deployments', { headers: { Authorization: 'Bearer ' + token } }).then(r => r.json())
if (!result.success) throw new Error('Unable to inspect project deployments.')
console.log(JSON.stringify(result.result.slice(0, 4).map(d => ({ id: d.id, environment: d.environment, url: d.url, status: d.latest_stage?.status, bindings: Object.keys(d.env_vars || {}) })), null, 2))
