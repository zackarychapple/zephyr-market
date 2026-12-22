import { appendFile } from 'node:fs/promises'
import { client, promote } from './zephyr.mjs'

const timing = {}
const message = await promote(await client(), undefined, timing)
const summary = timing.promoteMs === undefined ? message : [
  message, '', 'Production promotion request took ' + timing.promoteMs + ' ms.',
  'Verification took ' + timing.verifyMs + ' ms, including any retries.',
].join('\n')
console.log(summary)
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary + '\n')
