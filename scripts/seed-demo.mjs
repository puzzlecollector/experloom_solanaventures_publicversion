// Seed the shared marketplace with clearly-labelled demo content (synthetic samples).
//   On the server:  cd ~/experloom && ENV_FILE=.env.production DB_PATH=data/experloom.sqlite node scripts/seed-demo.mjs
// Experiences are registered on-chain by the admin registrar (priced in SOL).
// Company tasks are really funded into on-chain escrow (USDC / USDT / SOL) by a demo company
// wallet that first receives test tokens from the faucet. Idempotent: existing demo ids are skipped.
import { readFileSync, writeFileSync, existsSync, chmodSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes } from 'node:crypto'
import { getTransactionDecoder, getTransactionEncoder, partiallySignTransaction } from '@solana/kit'
import { loadEnv, openDatabase } from '../server/runtime.mjs'
import { signerFromSeed, b64, unb64 } from '../backend/chain.mjs'
import { prepareOperation, broadcastOperation, reconcile } from '../backend/operations.mjs'
import { row, run, id, now } from '../backend/security.mjs'
import { createAsset, createTask } from '../backend/catalog.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const env = loadEnv()
env.DB = openDatabase(process.env.DB_PATH || join(root, 'data', 'experloom.sqlite'))

async function demoUser(file, name, organization) {
  const path = join(root, 'data', file)
  let seed
  if (existsSync(path)) seed = JSON.parse(readFileSync(path, 'utf8')).seed
  else { seed = b64(randomBytes(32)); writeFileSync(path, JSON.stringify({ seed })); chmodSync(path, 0o600) }
  const signer = await signerFromSeed(seed)
  await run(env.DB, 'INSERT INTO users(address,profile,kind,created_at) VALUES(?,?,?,?) ON CONFLICT(address) DO UPDATE SET profile=excluded.profile',
    signer.address, JSON.stringify({ name, organization, bio: 'Demo account operated by Experloom', interests: [] }), 'demo', now())
  return signer
}
const user = (s) => row(env.DB, 'SELECT * FROM users WHERE address=?', s.address)
const sign = async (op, s) => b64(getTransactionEncoder().encode(await partiallySignTransaction([s.keyPair], getTransactionDecoder().decode(unb64(op.wire)))))
async function execute(actor, kind, body) {
  const u = await user(actor)
  const op = await prepareOperation(env, u, kind, body, id())
  await broadcastOperation(env, u, op.id, op.serverSigned ? undefined : await sign(op, actor))
  for (let i = 0; i < 120; i++) {
    const r = await reconcile(env, await row(env.DB, 'SELECT * FROM operations WHERE id=?', op.id))
    if (r.status === 'confirmed') return r
    if (r.status === 'failed') throw new Error(kind + ' failed: ' + JSON.stringify(r).slice(0, 300))
    await new Promise((x) => setTimeout(x, 1000))
  }
  throw new Error(kind + ' not finalized')
}

const experiences = [
  { id: 'demo-dishwasher-pov', category: 'Robotics', image: '/media/kitchen.webp', price: 0.08, modalities: ['Video', 'Text'], tags: ['egocentric', 'manipulation', 'household'],
    title: 'First-person: loading a dishwasher, hands visible',
    description: 'A continuous head-mounted take of loading a dishwasher: grasping plates, cups and cutlery, rotating items to fit, and closing the rack. Useful for robot imitation learning of household manipulation.',
    context: 'Evening kitchen clean-up after dinner for four, mixed dishware, partly full machine.', action: 'Sorted items by size, loaded the bottom rack first, angled bowls, placed cutlery handles down.',
    outcome: 'All items fitted in one load with no collisions; door closed on the first attempt.', reflection: 'The trick is planning the rack layout before picking up the first plate.' },
  { id: 'demo-laundry-folding', category: 'Robotics', image: '/media/craft.webp', price: 0.06, modalities: ['Video', 'Text'], tags: ['egocentric', 'deformable objects'],
    title: 'Folding laundry: shirts, towels and socks (egocentric)',
    description: 'Hands-visible footage of folding a mixed laundry basket with narrated intent at each step. Deformable-object handling is one of the hardest skills for home robots.',
    context: 'A basket of dry laundry on a bed: t-shirts, towels, paired socks.', action: 'Flattened each item, folded shirts in thirds, rolled towels, matched socks by colour.',
    outcome: 'Basket folded in under eight minutes into stable stacks.', reflection: 'Smoothing the fabric first makes every later fold faster and neater.' },
  { id: 'demo-rainy-night-drive', category: 'Driving data', image: '/media/city.webp', price: 0.1, modalities: ['Video', 'Sensor data', 'Text'], tags: ['dashcam', 'night', 'rain'],
    title: 'Rainy night city driving with faded lane markings',
    description: 'Dashcam interval of urban driving in heavy rain at night, with glare, faded markings and a cyclist merge. Annotated with the driver’s decisions and reasoning.',
    context: 'Downtown arterial road, 9 pm, heavy rain, reflections on asphalt.', action: 'Reduced speed, kept a wider gap, used the kerb line when markings disappeared.',
    outcome: 'Safe merge behind a cyclist without hard braking.', reflection: 'In glare, the road edge is more reliable than the painted lane.' },
  { id: 'demo-busan-dialect-voice', category: 'Speech & language', image: '/media/conversation.webp', price: 0.05, modalities: ['Audio', 'Text'], tags: ['Korean', 'dialect', 'voice'],
    title: 'Everyday Korean in Busan dialect — scripted + free speech',
    description: 'Phone-recorded speech samples in Gyeongsang (Busan) dialect: 40 scripted sentences and a free conversation about daily routines, with transcripts. Valuable for regional ASR and voice AI.',
    context: 'Quiet room, smartphone microphone, native Busan speaker in their 30s.', action: 'Read prompts naturally, then talked freely about commuting and food.',
    outcome: 'Clean recordings with aligned transcripts and dialect markers.', reflection: 'Dialect shows most in intonation, not just vocabulary.' },
  { id: 'demo-espresso-barista', category: 'Craft & skills', image: '/media/craft.webp', price: 0.04, modalities: ['Video', 'Text'], tags: ['barista', 'skill transfer'],
    title: 'Barista skill: dialing in espresso by taste',
    description: 'A professional barista adjusts grind, dose and time across five shots, explaining what they taste and why they change each variable. Tacit expertise rarely written down.',
    context: 'Café opening shift, new bag of beans, shots running fast and sour.', action: 'Tightened the grind in small steps, kept dose fixed, tasted each shot.',
    outcome: 'Balanced shot at 28 seconds on the fourth adjustment.', reflection: 'Change one variable at a time or you never learn which one mattered.' },
  { id: 'demo-debugging-incident', category: 'Professional insight', image: '/media/developer.webp', price: 0.03, modalities: ['Text'], tags: ['software', 'incident response'],
    title: 'On-call incident: tracing a memory leak in production',
    description: 'A step-by-step account of an on-call engineer isolating a memory leak under live traffic: hypotheses, dead ends, the tool that found it, and the fix. Reasoning traces for coding agents.',
    context: 'Payment API pods restarting every 40 minutes during peak traffic.', action: 'Compared heap snapshots, bisected recent deploys, found an unbounded cache.',
    outcome: 'Leak fixed with a size-bounded cache; restarts stopped.', reflection: 'Graph memory per pod first — the slope tells you whether it is a leak or a spike.' },
]

const tasks = [
  { currency: 'USDC', reward: 12, slots: 5, category: 'Robotics', scope: 'research', title: 'Record 60s of you loading a dishwasher (hands visible)',
    team: 'Atlas Robotics', description: 'We need first-person video of everyday kitchen manipulation for robot learning. Head- or chest-mounted phone, continuous take, both hands visible, no faces of other people.', requirements: ['Hands visible throughout', '30–90 seconds', 'No other people’s faces'] },
  { currency: 'USDT', reward: 8, slots: 5, category: 'Speech & language', scope: 'commercial', title: 'Read 30 short Korean sentences in your regional dialect',
    team: 'Voxa Speech AI', description: 'Native speakers of any Korean regional dialect read 30 provided sentences on a smartphone in a quiet room. Used to improve dialect speech recognition.', requirements: ['Native speaker', 'Quiet room', 'Smartphone recording is fine'] },
  { currency: 'SOL', reward: 0.02, slots: 4, category: 'Everyday life', scope: 'research', title: 'Film yourself folding one basket of laundry',
    team: 'Homebot Lab', description: 'Egocentric footage of folding a mixed laundry basket, narrating what you do. Helps household robots learn deformable-object handling.', requirements: ['Egocentric view', 'Narrate each step', 'At least 5 items'] },
]

if (env.SOLANA_NETWORK === 'mainnet') throw new Error('Demo seeding is for devnet only: sample listings have no real files.')
const creator = await demoUser('demo-creator.json', 'Experloom demo creators', 'Synthetic samples')
const company = await demoUser('demo-company.json', 'Atlas Robotics (demo)', 'Demo company')
console.log('creator', creator.address, '\ncompany', company.address)

for (const e of experiences) {
  if (await row(env.DB, 'SELECT 1 FROM assets WHERE id=?', e.id)) { console.log('skip', e.id); continue }
  const asset = await createAsset(env, await user(creator), { ...e, allowedLicenses: ['ownership', 'research', 'commercial', 'evaluation'], files: [], synthetic: true,
    rightsConfirmed: true, consentConfirmed: true, language: e.tags.includes('Korean') ? 'Korean' : 'English' })
  console.log('✔ experience', e.id, asset.chainAddress ? 'on-chain ' + asset.chainAddress : '(registers at first purchase)')
}

const openTasks = await row(env.DB, "SELECT COUNT(*) AS n FROM tasks WHERE owner=? AND status!='closed'", company.address)
if (openTasks.n >= tasks.length) console.log('skip tasks (already seeded)')
else {
  await execute(company, 'faucet', {}).then(() => console.log('✔ faucet: company received test USDC, USDT, SOL'))
  for (const t of tasks) {
    const task = await createTask(env, await user(company), { ...t, deadline: new Date(now() + 30 * 86400_000).toISOString().slice(0, 10) })
    const op = await execute(company, 'fund-task', { taskId: task.id })
    console.log(`✔ task funded in ${t.currency}: ${t.title}`, op.explorerUrl || op.signature || '')
  }
}
console.log('done')
process.exit(0)
