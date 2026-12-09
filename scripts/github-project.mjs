// Uses the existing Windows Git Credential Manager login without printing it.
import { spawn } from 'node:child_process'
const credentials = await new Promise((resolve, reject) => {
  const child = spawn('git', ['credential', 'fill'], { env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' }, windowsHide: true })
  let output = ''
  child.stdout.on('data', bytes => { output += bytes })
  child.stderr.resume()
  child.on('error', reject)
  child.on('close', code => code === 0 ? resolve(Object.fromEntries(output.trim().split('\n').map(line => { const index = line.indexOf('='); return [line.slice(0,index),line.slice(index+1).trim()] }))) : reject(new Error('Sign in to GitHub using Git Credential Manager first.')))
  child.stdin.end('protocol=https\nhost=github.com\nusername=kimkevin2657\n\n')
})
async function github(route, body) {
  const response = await fetch('https://api.github.com' + route, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + credentials.password, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
  return { status: response.status, data: await response.json() }
}
const me = await github('/user')
if (me.status !== 200 || me.data.login !== 'kimkevin2657') throw new Error('The intended GitHub account could not be verified.')
let repo = await github('/repos/' + me.data.login + '/experloom')
if (repo.status === 404 && process.argv.includes('--create')) repo = await github('/user/repos', { name: 'experloom', description: 'Experloom — human experience marketplace with encrypted IPFS data and real Solana devnet LIVD payments.', private: true, auto_init: false })
if (![200,201,404].includes(repo.status)) throw new Error('GitHub repository request failed: HTTP ' + repo.status)
console.log(JSON.stringify({ account: me.data.login, exists: repo.status !== 404, url: repo.data.html_url || null, private: repo.data.private, defaultBranch: repo.data.default_branch, sizeKB: repo.data.size, writable: repo.data.permissions?.push }, null, 2))
if (process.argv.includes('--checks') && repo.status !== 404) {
  const runs = await github('/repos/' + me.data.login + '/experloom/actions/runs?per_page=3')
  if (runs.status !== 200) throw new Error('Could not read repository check status: HTTP ' + runs.status)
  console.log(JSON.stringify({ checks: runs.data.workflow_runs.map(run => ({ name:run.name, commit:run.head_sha, status:run.status, conclusion:run.conclusion, url:run.html_url })) },null,2))
}
