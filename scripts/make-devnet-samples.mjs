import { mkdir, readFile, writeFile, stat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { seedExperiences, seedRequests } from '../src/data.js'

const root = new URL('../.local/devnet/sample-data/', import.meta.url)
await mkdir(root, { recursive: true })
const datasets = []
const notice = 'SYNTHETIC DEMONSTRATION DATA. These fictional scenarios and programmatically generated signals are for testing the Experloom devnet marketplace. They are not observations of real people, professional advice, real driving recordings, or evidence of model performance.'
for (const [index, item] of seedExperiences.entries()) {
  const directory = new URL(item.id + '/', root)
  await mkdir(directory, { recursive: true })
  const episode = {
    schema: 'experloom.synthetic-experience.v1', id: item.id + '-episode-001', synthetic: true, notice,
    title: item.title, category: item.category, context: item.context, action: item.action, outcome: item.outcome,
    reflection: item.reflection, observation_type: 'fictional_teaching_case',
    perspective: { source: 'authored_example', self_reported: true, subjective_experience_measured: false, uncertainty: 'Qualitative scenario; no empirical validation.' },
    knowledge_change: { before: 'The initial rule does not address the situation.', after: item.reflection },
    relationships: [{ from: 'context', to: 'action', evidence: 'scenario_authorship' }, { from: 'outcome', to: 'knowledge_change', evidence: 'scenario_authorship' }],
    rights: { source: 'Original synthetic project demonstration', personal_data: false, allowed_scopes: item.allowedLicenses || ['ownership','research','commercial','evaluation'], limitations: item.usageRestrictions || ['No representation as real participant data.'] },
  }
  await writeFile(new URL('experience.json', directory), JSON.stringify(episode, null, 2) + '\n')
  const events = [
    { time_s: 0, event: 'situation', content: item.context, source: 'synthetic' },
    { time_s: 1, event: 'action', content: item.action, source: 'synthetic' },
    { time_s: 2, event: 'outcome', content: item.outcome, source: 'synthetic' },
    { time_s: 3, event: 'reflection', content: item.reflection, source: 'synthetic' },
  ]
  await writeFile(new URL('events.jsonl', directory), events.map(value => JSON.stringify(value)).join('\n') + '\n')
  const readme = `# ${item.title}\n\n${notice}\n\n## Files\n\n- experience.json: one fictional structured experience with context, action, outcome and perspective.\n- events.jsonl: four synthetic time-ordered events.\n\nThe marketplace encrypts these bytes before publishing them to IPFS. A finalized Solana devnet payment controls access through the backend. LIVD has no monetary value.\n\nThe full learning trajectory is an illustration of a possible Experience Model input, not a trained model result.\n`
  await writeFile(new URL('README.md', directory), readme)
  const files = ['experience.json','events.jsonl','README.md']
  if (item.id === 'road-009') files.push('synthetic-road-4s.mp4', 'frame-labels.json')
  else if (item.id === 'voice-011') files.push('synthetic-calibration-tone.wav')
  else if (['Robotics','Craft & skills'].includes(item.category)) {
    const lines = ['time_s,x_m,y_m,z_m,force_n,synthetic']
    for (let i=0;i<25;i++) lines.push([i/10, (0.12 + i*0.002).toFixed(3), (0.04*Math.sin(i/10)).toFixed(3), (0.1+i*0.001).toFixed(3), (1 + 0.2*Math.sin(i/3)).toFixed(3), true].join(','))
    await writeFile(new URL('synthetic-motion.csv', directory), lines.join('\n') + '\n')
    files.push('synthetic-motion.csv')
  }
  const entries = []
  for (const name of files) {
    const bytes = await readFile(new URL(name, directory))
    entries.push({ path: item.id + '/' + name, name, size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), type: ({ json: 'application/json', jsonl: 'application/x-ndjson', md: 'text/markdown', csv: 'text/csv', mp4: 'video/mp4', wav: 'audio/wav' })[name.split('.').at(-1)] })
  }
  datasets.push({ creatorIndex: index % 3, files: entries, asset: {
    id: item.id, title: item.title, category: item.category, image: item.image, price: item.price,
    description: `A synthetic teaching episode: ${item.context} Includes actual downloadable JSON and an event trace.${item.id === 'road-009' ? ' Also includes a four-second programmatically drawn video, not real road footage.' : item.id === 'voice-011' ? ' The audio file is a calibration tone, not human speech.' : ''} No real participant data is included.`,
    context: item.context, action: item.action, outcome: item.outcome, reflection: item.reflection,
    modalities: item.id === 'road-009' ? ['Text','Video'] : item.id === 'voice-011' ? ['Text','Audio'] : files.some(v=>v.endsWith('.csv')) ? ['Text','Sensor data'] : ['Text'],
    allowedLicenses: item.allowedLicenses || ['ownership','research','commercial','evaluation'],
    usageRestrictions: ['Synthetic demonstration only; not a real human dataset.', ...(item.usageRestrictions || [])],
    tags: ['Synthetic sample', ...item.tags.slice(0,3)], rightsConfirmed: true, consentConfirmed: true, synthetic: true,
  } })
}
const deadline = new Date(Date.now() + 14*86400_000).toISOString().slice(0,10)
const tasks = seedRequests.map((item, index) => ({ ...item, claimed: 0, slots: 3, reward: Math.min(item.reward, 35), budget: undefined, deadline,
  team: 'Experloom sample AI team', synthetic: true, scope: 'research', duration: 'About 10 minutes', reviewDays: 3,
  description: `Fictional devnet brief for demonstrating the company-to-contributor workflow. ${item.description} This sample buyer is operated by the project; it is not evidence of external commercial demand.`,
  purpose: 'Test the data request, contribution review and real devnet reward workflow.',
}))
const manifest = { schema: 'experloom.sample-seed.v1', synthetic: true, notice, creators: [
  { name: 'Alex Morgan · sample creator', organization: 'Fictional road and field studies' },
  { name: 'Jordan Lee · sample creator', organization: 'Fictional everyday learning studio' },
  { name: 'Sam Rivera · sample creator', organization: 'Fictional language and expert studies' },
], company: { name: 'Experloom sample AI team', organization: 'Experloom sample AI team' }, datasets, tasks }
await writeFile(new URL('manifest.json', root), JSON.stringify(manifest, null, 2) + '\n')
console.log(JSON.stringify({ datasets: datasets.length, tasks: tasks.length, files: datasets.reduce((sum,d)=>sum+d.files.length,0), bytes: datasets.reduce((sum,d)=>sum+d.files.reduce((total,f)=>total+f.size,0),0), synthetic: true }))
