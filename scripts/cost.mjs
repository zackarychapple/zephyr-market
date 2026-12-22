import { appendFile, readFile, writeFile } from 'node:fs/promises'

// Vers pay-as-you-go, https://vers.sh/pricing. Keep the allocation here and in the create request identical.
export const allocation = { vcpu_count: 1, mem_size_mib: 256, fs_size_mib: 2048 }
const rates = { cpuHour: 0.04, gibHour: 0.01, gibMonth: 0.10, trafficGB: 0.09 }

export function estimateCost({ runtimeMs, networkBytes, laps }) {
  if (!Number.isSafeInteger(runtimeMs) || runtimeMs <= 0 ||
      !Number.isSafeInteger(laps) || laps < 0 ||
      (networkBytes !== null && (!Number.isSafeInteger(networkBytes) || networkBytes < 0))) {
    throw Error('Invalid Vers usage record.')
  }
  const hours = runtimeMs / 3600000
  const cpu = hours * allocation.vcpu_count * rates.cpuHour
  const memory = hours * allocation.mem_size_mib / 1024 * rates.gibHour
  const disk = hours * allocation.fs_size_mib / 1024 * rates.gibMonth / 730
  const network = networkBytes === null ? null : networkBytes / 1e9 * rates.trafficGB
  const total = cpu + memory + disk + (network ?? 0)
  return { cpu, memory, disk, network, total, perLap: laps ? total / laps : null }
}

// A verified lap can reach the replay before the VM has shut down.
export function costForLap(frame, runs) {
  const { build, timing } = frame
  if (timing?.build !== build || !/^\d+-\d+-[1-9]\d*$/.test(build)) return null
  const [runId, attempt, lap] = build.split('-')
  const run = runs.find(r => r.runId === runId && r.attempt === attempt)
  if (run && run.laps >= Number(lap)) {
    return { total: run.usd.total, perLap: run.usd.perLap, laps: run.laps,
      complete: true, traffic: run.networkBytes !== null }
  }
  // Preserve a completed estimate if the run has rotated out of the five-row table.
  if (frame.cost?.complete) return frame.cost
  const runtimeMs = timing.vmElapsedMs
  if (!Number.isSafeInteger(runtimeMs) || runtimeMs <= 0) return null
  const laps = Number(lap)
  const { total, perLap } = estimateCost({ runtimeMs, networkBytes: null, laps })
  return { total, perLap, laps, complete: false, traffic: false }
}

export async function recentRuns(file) {
  try {
    const records = JSON.parse(await readFile(file, 'utf8'))
    if (!Array.isArray(records)) return []
    return records.slice(0, 5).flatMap(({ runId, attempt, finishedAt, runtimeMs, networkBytes, laps, usd }) => {
      if (!/^\d+$/.test(runId) || !/^\d+$/.test(attempt) || !Number.isFinite(Date.parse(finishedAt))) return []
      if (![runtimeMs, laps].every(Number.isSafeInteger) || runtimeMs <= 0 || laps < 0 || laps > 10) return []
      if (networkBytes !== null && (!Number.isSafeInteger(networkBytes) || networkBytes < 0)) return []
      const {cpu, memory, disk, network, total, perLap} = usd
      if (![cpu, memory, disk, total, network ?? 0, perLap ?? 0].every(n => Number.isFinite(n) && n >= 0)) return []
      return [{ runId, attempt, finishedAt, runtimeMs, networkBytes, laps, usd:{cpu, memory, disk, network, total, perLap} }]
    })
  } catch {
    return []
  }
}

export async function recordCost({ runtimeMs, finishedAt, networkBytes }) {
  const { GITHUB_RUN_ID: runId, GITHUB_RUN_ATTEMPT: attempt, RUNNER_TEMP: temp } = process.env
  const file = temp + '/vers-costs.json'
  const runs = await recentRuns(file)
  // A failed run can still incur a charge. Never count a cached lap from another run.
  const lastLap = await readFile(temp + '/last-lap.json', 'utf8').catch(() => '{}')
  const build = JSON.parse(lastLap).build ?? ''
  const laps = build.startsWith(runId + '-' + attempt + '-') ? Number(build.split('-')[2]) : 0
  const usd = estimateCost({ runtimeMs, networkBytes, laps })
  const record = { runId, attempt, finishedAt, runtimeMs, networkBytes, laps, usd }
  await writeFile(file, JSON.stringify([record, ...runs].slice(0, 5)))
  const money = n => n === null ? '—' : '$' + n.toFixed(6)
  const summary = [
    '### Vers · estimated cost for this run',
    '**' + money(usd.total) + '** for ' + (runtimeMs / 1000).toFixed(2) + ' seconds. ' +
      laps + ' verified live laps. Average per lap ' + money(usd.perLap) + '.',
    '',
    '| CPU | Memory | Disk | Traffic |',
    '| ---: | ---: | ---: | ---: |',
    '| ' + [usd.cpu, usd.memory, usd.disk, usd.network].map(money).join(' | ') + ' |',
    '',
    '[Vers list prices](https://vers.sh/pricing) before credits, discounts and meter rounding. ' +
      (networkBytes === null ? 'Traffic counters were unavailable. This estimate excludes traffic.' :
        networkBytes + ' bytes sent and received before shutdown.'),
    '',
  ].join('\n')
  console.log('Vers cost ' + JSON.stringify(record))
  await appendFile(process.env.GITHUB_STEP_SUMMARY, summary)
}
