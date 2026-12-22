import { spawnSync } from 'node:child_process'
import { appendFile, readFile, writeFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { client, origin, readVersion, targets } from './zephyr.mjs'
import { timingSummary, zephyrTimes } from './timing.mjs'

async function verify(versionUrl, build) {
  const api = await client()
  for (let attempt = 1; ; attempt++) {
    try {
      const { live } = await targets(api)
      if (live.url !== origin(versionUrl)) throw Error('Live Updates does not point to the new version.')
      const served = await readVersion(live)
      if (served.build !== build) throw Error('Zephyr serves a different build.')
      return
    } catch (error) {
      if (attempt === 6) throw error
      await delay(3000)
    }
  }
}

const { build } = JSON.parse(await readFile('dist/snapshot.json', 'utf8'))
const { execMs, requestMs, retryWaitMs = 0 } = JSON.parse(await readFile(process.argv[2], 'utf8'))
const started = performance.now()
const cli = spawnSync('./node_modules/.bin/ze-cli', ['deploy', 'dist', '--format', 'json'], { encoding: 'utf8' })
const cliMs = Math.round(performance.now() - started)
if (cli.error) throw cli.error
process.stderr.write(cli.stderr)
if (cli.status !== 0) throw Error('Zephyr CLI failed to publish ' + build)
const { versionUrl } = JSON.parse(cli.stdout)
if (!versionUrl) throw Error('Zephyr did not return a version URL.')
const lap = {
  build, vmReadyMs: Number(process.env.VERS_STARTUP_MS),
  execMs, requestMs, retryWaitMs, ...zephyrTimes(cli.stderr), cliMs, verifyMs: null,
}
if (lap.deployMs === null) console.warn('::warning::Zephyr did not report its edge deployment time.')
if (process.env.MODE === 'live') {
  const checking = performance.now()
  await verify(versionUrl, build)
  lap.verifyMs = Math.round(performance.now() - checking)
  lap.vmElapsedMs = Date.now() - Number(process.env.VERS_CREATED_MS)
  console.log('Verified ' + versionUrl)
  await writeFile(process.env.RUNNER_TEMP + '/last-lap.json', JSON.stringify(lap))
} else {
  console.log(versionUrl)
}
console.log('Lap timings ' + JSON.stringify(lap))
await appendFile(process.env.GITHUB_STEP_SUMMARY, timingSummary(lap))
