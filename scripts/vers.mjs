import { allocation, recordCost } from './cost.mjs'
import { randomUUID } from 'node:crypto'
import { appendFile, readFile, writeFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { needsNewerQuotes, priceURL, validate } from './market.mjs'

const imageName = 'zephyr-market-python-3-12-slim'
const key = process.env.VERS_API_KEY
if (!key) throw Error('Set VERS_API_KEY in GitHub Actions.')

async function request(path, method = 'GET', data) {
  const headers = { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }
  if (method !== 'GET') headers['Idempotency-Key'] = randomUUID()
  const res = await fetch('https://api.vers.sh/api/v2/' + path, {
    method, headers, body: JSON.stringify(data), redirect: 'error', signal: AbortSignal.timeout(60000),
  })
  if (!res.ok) throw Error(`Vers ${method} ${path} returned HTTP ${res.status}`)
  return res.json()
}

async function complete(operation) {
  const deadline = Date.now() + 180000
  while (operation.status === 'pending' && Date.now() < deadline) {
    await delay(1500)
    operation = await request('operations/' + operation.operation_id)
  }
  if (operation.status !== 'succeeded') {
    throw Error(`Vers operation ${operation.operation_id} ended with status ${operation.status}`)
  }
  return operation
}

async function start() {
  const { images } = await request('images')
  let imageId = images.find(image => image.name === imageName)?.image_id
  if (!imageId) {
    console.log('Importing the Python image into Vers.')
    const image = await complete(await request('images', 'POST', {
      name: imageName, source: { type: 'public_registry', image_ref: 'docker.io/library/python:3.12-slim' },
    }))
    imageId = (image.result ?? image.resource)?.id
  }
  if (!imageId) throw Error('Vers did not return an image ID.')
  const started = performance.now()
  const sentAt = Date.now()
  const creation = await complete(await request('computers?wait_ms=15000', 'POST', {
    // The VM expires even if GitHub cancels the job before the cleanup step.
    keep_alive: false, remove_on_workload_exit: true,
    vm_config: {
      oci_image_id: imageId, ...allocation,
      command: ['sleep', '900'], args: [],
      labels: { name: 'zephyr-market', run: process.env.GITHUB_RUN_ID },
    },
  }))
  const vmReadyMs = Math.round(performance.now() - started)
  const vm = creation.result ?? creation.resource
  if (!vm?.id) throw Error('Vers did not return a computer ID.')
  const createdAt = Date.parse(creation.created_at)
  await appendFile(process.env.GITHUB_OUTPUT, 'computer=' + vm.id + '\n' +
    'created=' + (Number.isFinite(createdAt) ? createdAt : sentAt) + '\n')
  await appendFile(process.env.GITHUB_OUTPUT, 'startup=' + vmReadyMs + '\n')
  console.log('Vers VM ready in ' + vmReadyMs + ' ms.')
}

async function capture(path) {
  // Only the public URL and this program cross the VM boundary.
  const program = [
    'import json, sys, time, urllib.request',
    'req = urllib.request.Request(sys.argv[1], headers={"User-Agent": "Zephyr-Market/1.0"})',
    'started = time.perf_counter_ns()',
    'with urllib.request.urlopen(req, timeout=15) as r: data = r.read(16384)',
    'elapsed = round((time.perf_counter_ns() - started) / 1e6)',
    'print(json.dumps({"quotes": json.loads(data), "requestMs": elapsed}))',
  ].join('\n')
  const started = performance.now()
  const result = await request(path + '/exec', 'POST', {
    command: ['python3', '-c', program, priceURL.href], timeout_secs: 25,
  })
  const execMs = Math.round(performance.now() - started)
  if (result.exit_code !== 0) {
    const reason = result.stderr?.match(/HTTP Error \d+/)?.[0] ?? 'request failed'
    throw Error('Vers could not fetch CoinGecko prices: ' + reason)
  }
  const { quotes, requestMs } = JSON.parse(result.stdout)
  if (!Number.isSafeInteger(requestMs) || requestMs < 0) throw Error('Invalid request time.')
  validate(quotes, Date.now())
  console.log('Vers exec ' + execMs + ' ms including CoinGecko ' + requestMs + ' ms.')
  return { quotes, requestMs, execMs }
}

async function traffic(path) {
  // Sample both directions on non-loopback interfaces immediately before deletion.
  const program = [
    'rows = open("/proc/net/dev").read().splitlines()[2:]',
    'stats = [row.split(":", 1) for row in rows]',
    'counters = [values.split() for name, values in stats if name.strip() != "lo"]',
    'if counters: print(sum(int(row[0]) + int(row[8]) for row in counters))',
  ].join('\n')
  const result = await request(path + '/exec', 'POST', {
    command: ['python3', '-c', program], timeout_secs: 5,
  })
  const bytes = Number(result.stdout)
  if (result.exit_code !== 0 || !result.stdout?.trim() || !Number.isSafeInteger(bytes) || bytes < 0) return null
  return bytes
}

const [, , task, file] = process.argv
const id = process.env.VERS_COMPUTER
if (task === 'start') {
  await start()
} else if (!id) {
  throw Error('Missing Vers computer ID.')
} else if (task === 'capture') {
  const prior = process.env.MODE === 'live'
    ? JSON.parse(await readFile(process.argv[4], 'utf8')).previous.live.quotes
    : null
  const path = 'computers/' + id
  const result = await capture(path)
  if (needsNewerQuotes(result.quotes, prior)) {
    console.log('CoinGecko has not advanced. Checking again in 20 seconds.')
    await delay(20000)
    const next = await capture(path)
    result.quotes = next.quotes
    result.requestMs += next.requestMs
    result.execMs += next.execMs
    result.retryWaitMs = 20000
  }
  await writeFile(file, JSON.stringify(result))
} else if (task === 'delete') {
  const path = 'computers/' + id
  const networkBytes = await traffic(path).catch(() => null)
  const deletion = await complete(await request(path, 'DELETE'))
  console.log('Vers confirmed VM deletion.')
  const completed = Date.parse(deletion.completed_at)
  const end = Number.isFinite(completed) ? completed : Date.now()
  await recordCost({
    runtimeMs: end - Number(process.env.VERS_CREATED_MS),
    finishedAt: new Date(end).toISOString(), networkBytes,
  })
} else {
  throw Error('Unknown Vers operation.')
}
