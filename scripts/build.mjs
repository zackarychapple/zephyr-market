import { access, cp, mkdir, writeFile } from 'node:fs/promises'
import { json, priceURL, snapshot } from './market.mjs'
import { client, readVersion, targets } from './zephyr.mjs'

const mode = process.argv[2] ?? 'local'
if (!['local', 'live', 'bootstrap'].includes(mode)) throw Error('Unknown build mode')
const previous = {}
if (mode !== 'local') await access('site/index.html')
if (mode === 'live') {
  const { live, production } = await targets(await client())
  previous.live = await readVersion(live)
  previous.production = await readVersion(production)
}
const quotes = await json(priceURL)
const build = process.env.GITHUB_RUN_ID
  ? process.env.GITHUB_RUN_ID + '-' + process.env.GITHUB_RUN_ATTEMPT
  : 'local'
const data = snapshot(build, quotes, previous)
await mkdir('dist', { recursive: true })
if (mode !== 'local') await cp('site', 'dist', { recursive: true })
await writeFile('dist/snapshot.json', JSON.stringify(data) + '\n')
console.log('Captured six USD prices at ' + data.capturedAt)
