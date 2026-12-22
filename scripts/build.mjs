import { costForLap, recentRuns } from './cost.mjs'
import { timedHistory } from './history.mjs'
import { previousTiming, promotionTiming } from './timing.mjs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { json, priceURL, snapshot } from './market.mjs'
import { render } from './render.mjs'

const mode = process.argv[2] ?? 'local'
if (!['local', 'live', 'bootstrap'].includes(mode)) throw Error('Unknown build mode')
const { previous, origins } = mode === 'live'
  ? JSON.parse(await readFile(process.argv[4], 'utf8'))
  : { previous: {} }
const quotes = mode === 'local' ? await json(priceURL) : JSON.parse(await readFile(process.argv[3], 'utf8')).quotes
const build = process.env.GITHUB_RUN_ID
  ? [process.env.GITHUB_RUN_ID, process.env.GITHUB_RUN_ATTEMPT, process.env.LAP].join('-')
  : 'local'
const data = { ...snapshot(build, quotes, previous), origins }
if (mode === 'live') {
  data.lastLap = await previousTiming(process.env.RUNNER_TEMP + '/last-lap.json', previous.live.build)
  data.history = await timedHistory(previous.live, data.lastLap)
  data.versRuns = await recentRuns(process.env.RUNNER_TEMP + '/vers-costs.json')
  for (const frame of data.history) frame.cost = costForLap(frame, data.versRuns)
  data.promotion = await promotionTiming(process.env.RUNNER_TEMP + '/promotion.json')
}
if (mode !== 'local') data.source = 'CoinGecko via Vers'
for (const [name, prior] of Object.entries(previous)) {
  data.comparisons[name].url = prior.url
  data.comparisons[name].capturedAt = prior.capturedAt
}
await mkdir('dist', { recursive: true })
await writeFile('dist/index.html', await render(data))
await writeFile('dist/snapshot.json', JSON.stringify(data) + '\n')
console.log('Captured six USD prices at ' + data.capturedAt)
