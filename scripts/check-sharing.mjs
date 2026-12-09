import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
const directory = '.local/gitignore-check'
await mkdir(directory, { recursive: true })
const rootRules = await readFile('../.gitignore','utf8').catch(error => { if (error.code === 'ENOENT') return ''; throw error }), projectRules = await readFile('.gitignore','utf8')
await writeFile(directory + '/.gitignore', rootRules + '\n' + projectRules)
const init = spawnSync('git', ['init','--quiet',directory], { encoding: 'utf8' })
if (init.status !== 0) throw new Error('Could not create the isolated ignore-rule check.')
const privatePaths = ['.env.ipfs.local','.env.ipfps.local','.env.fal.local','.env.solana.local','.dev.vars','.local/devnet/secrets.json','.local/devnet/cloudflare-secrets.json','.local/devnet/deploy-journal.json','.local/devnet/browser-tests/fixture/company.json','.wrangler/state/v3/d1/private.sqlite','test-results/devnet/private-state.json','nested/.env.ipfs.local','nested/.local/devnet/secrets.json','nested/creator-keypair.json']
const check = spawnSync('git', ['-C',directory,'check-ignore','--no-index','--stdin'], { input: privatePaths.join('\n')+'\n', encoding: 'utf8' })
const ignored = new Set(check.stdout.trim().split(/\r?\n/))
const missing = privatePaths.filter(path => !ignored.has(path))
if (missing.length) throw new Error('Private paths are not ignored: ' + missing.join(', '))
const result = { checkedAt: new Date().toISOString(), ignoredPrivatePaths: privatePaths.length, rootAndProjectRules: !!rootRules, valuesDisplayed: false }
await mkdir('test-results/devnet', { recursive: true })
await writeFile('test-results/devnet/gitignore-check.json', JSON.stringify(result,null,2))
console.log(JSON.stringify(result))
