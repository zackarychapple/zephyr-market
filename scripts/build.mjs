import { mkdir, writeFile } from 'node:fs/promises'
import { json, priceURL, snapshot } from './market.mjs'
import { client, origin, readVersion, targets } from './zephyr.mjs'
import { render } from './render.mjs'

const mode = process.argv[2] ?? 'local'
if (!['local', 'live', 'bootstrap'].includes(mode)) throw Error('Unknown build mode')
const previous = {}
let origins
if (mode === 'live') {
  const { live, production } = await targets(await client())
  origins = { live: origin(live.remote_host), production: origin(production.remote_host) }
  previous.live = await readVersion(live)
  previous.production = await readVersion(production)
}
const quotes = await json(priceURL)
const build = process.env.GITHUB_RUN_ID
  ? process.env.GITHUB_RUN_ID + '-' + process.env.GITHUB_RUN_ATTEMPT
  : 'local'
const data = { ...snapshot(build, quotes, previous), origins }
for (const [name, prior] of Object.entries(previous)) {
  if (prior) data.comparisons[name].url = prior.url
}
await mkdir('dist', { recursive: true })
await writeFile('dist/index.html', await render(data))
await writeFile('dist/snapshot.json', JSON.stringify(data) + '\n')
console.log('Captured six USD prices at ' + data.capturedAt)
