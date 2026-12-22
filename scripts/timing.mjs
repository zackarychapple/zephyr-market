import { stripVTControlCharacters } from 'node:util'
import { readFile } from 'node:fs/promises'

export function zephyrTimes(stderr) {
  // ze-cli 1.11.1 writes the receipt to stdout and its own timers to stderr.
  const log = stripVTControlCharacters(stderr)
  function extract(pattern) {
    const match = log.match(pattern)
    return match ? Number(match[1]) : null
  }
  return {
    assetUploadMs: extract(/assets uploaded in (\d+)ms/),
    snapshotUploadMs: extract(/Uploaded ci snapshot in (\d+)ms/),
    targetUpdateMs: extract(/Updated \d+ targets? in (\d+)ms/),
    deployMs: extract(/Deployed to Zephyr's edge in (\d+)ms/),
  }
}

export const fields = {
  vmReadyMs: 'Vers startup',
  execMs: 'Vers exec',
  requestMs: 'CoinGecko',
  retryWaitMs: 'Retry wait',
  assetUploadMs: 'Assets',
  snapshotUploadMs: 'Snapshot',
  targetUpdateMs: 'Targets',
  deployMs: 'Zephyr deploy',
  cliMs: 'Full CLI',
  verifyMs: 'Verification',
}

export function timingSummary(lap) {
  const columns = Object.keys(fields)
  const header = [
    '### Pit Lane · milliseconds',
    'Startup occurs once per VM. Vers exec includes CoinGecko. Asset and snapshot uploads can overlap.',
    'Zephyr deploy includes target updates. Full CLI includes deployment. Verification runs afterward. A dash means no measurement.',
    '',
    '| Lap | ' + Object.values(fields).join(' | ') + ' |',
    '| --- |' + ' ---: |'.repeat(columns.length),
  ]
  const row = '| ' + [lap.build, ...columns.map(key => lap[key] ?? '—')].join(' | ') + ' |'
  return (lap.build.endsWith('-1') ? header.join('\n') + '\n' : '') + row + '\n'
}

export async function previousTiming(file, previousBuild) {
  // Use only an exact match. A cold cache or a missed run cannot label a different lap.
  try {
    const lap = JSON.parse(await readFile(file, 'utf8'))
    if (!/^\d+-\d+-\d+$/.test(lap.build) || lap.build !== previousBuild) return null
    const result = { build: lap.build }
    for (const key of [...Object.keys(fields), 'vmElapsedMs']) {
      const value = lap[key]
      result[key] = Number.isSafeInteger(value) && value >= 0 ? value : null
    }
    return result
  } catch {
    return null
  }
}
export async function promotionTiming(file) {
  try {
    const { build, runId, verifiedAt, promoteMs, verifyMs } = JSON.parse(await readFile(file, 'utf8'))
    if (!/^\d+-\d+-\d+$/.test(build) || !/^\d+$/.test(runId) || !Number.isFinite(Date.parse(verifiedAt))) return null
    if (![promoteMs, verifyMs].every(value => Number.isSafeInteger(value) && value >= 0)) return null
    return { build, runId, verifiedAt, promoteMs, verifyMs }
  } catch {
    return null
  }
}
