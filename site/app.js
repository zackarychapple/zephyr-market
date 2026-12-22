const byId = id => document.getElementById(id)
const snapshot = JSON.parse(byId('snapshot').textContent)
const assets = {
  bitcoin: ['BTC', 2], ethereum: ['ETH', 2], solana: ['SOL', 2],
  ripple: ['XRP', 6], dogecoin: ['DOGE', 8], cardano: ['ADA', 6],
}
const tracks = ['live', 'production']
const localTrack = new URLSearchParams(location.search).get('track')
const track = tracks.find(name => snapshot.origins?.[name] === location.origin)
  ?? (localTrack === 'production' ? 'production' : 'live')
const comparison = snapshot.comparisons[track]
if (comparison?.url) {
  const previous = new URL(comparison.url)
  previous.searchParams.set('track', track)
  byId('previous').href = previous.href
  byId('previous').hidden = false
}
const local = snapshot.build === 'local'
const label = track === 'live' ? 'Live Updates' : 'Production'

if (snapshot.origins) {
  byId('config').textContent = 'The zephyr-market app uses one tag and two environments.'
  for (const name of tracks) byId(name).href = snapshot.origins[name]
}
byId(track).setAttribute('aria-current', 'page')
byId('build').textContent = local ? 'Local preview' : 'Build ' + snapshot.build
byId('baseline').textContent = comparison
  ? label + ' / Change since build ' + comparison.build
  : label + ' / First snapshot. The next release will show price changes.'
const timestamp = byId('captured')
timestamp.dateTime = snapshot.capturedAt
timestamp.textContent = new Date(snapshot.capturedAt).toUTCString()

function price(amount, decimals) {
  return amount.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

const rows = Object.entries(assets).map(([id, [ticker, decimals]]) => ({
  ticker, decimals, usd: snapshot.quotes[id].usd, change: comparison?.changes[id],
}))
if (comparison) rows.sort((a, b) => b.change.percent - a.change.percent)
const peak = Math.max(...rows.map(row => Math.abs(row.change?.percent ?? 0)))
rows.forEach(({ ticker, decimals, usd, change }, i) => {
  const row = byId('prices').insertRow()
  const rank = row.insertCell()
  rank.textContent = change ? String(i + 1).padStart(2, '0') : '—'
  if (change) rank.className = 'rank'
  row.insertCell().textContent = ticker
  const bar = row.insertCell()
  bar.className = 'bar'
  bar.setAttribute('aria-hidden', 'true')
  const move = row.insertCell()
  move.textContent = '—'
  if (change) {
    const value = change.percent
    const direction = value > 0 ? 'up' : value < 0 ? 'down' : ''
    const sign = value > 0 ? '+' : value < 0 ? '−' : ''
    const percent = Math.abs(value)
    move.textContent = sign + (percent && percent < 0.001 ? '<0.001' : percent.toFixed(3)) + '%'
    move.title = 'Previous price $' + price(change.previousUSD, decimals)
    if (direction) {
      bar.classList.add(direction)
      move.className = direction
      const meter = document.createElement('i')
      meter.style.width = (Math.abs(value) / peak * 46) + '%'
      bar.append(meter)
    }
  }
  row.insertCell().textContent = price(usd, decimals)
})

// Keep the example independent of the real version and its prices.
const steps = [
  [418, 414, 'Promote #418', 'Try a promotion. This simulation changes only the diagram.'],
  [418, 418, 'Build #419', 'Both environments now serve #418. Zephyr reused the existing build.'],
  [419, 418, 'Reset example', 'The tag and Live Updates moved to #419. Production still serves #418.'],
]
let step = 0
byId('advance').addEventListener('click', () => {
  step = (step + 1) % steps.length
  const [live, production, action, result] = steps[step]
  byId('tag-version').textContent = '#' + live
  byId('live-version').textContent = '#' + live
  byId('prod-version').textContent = '#' + production
  byId('prod-version').classList.toggle('up', live === production)
  byId('advance').textContent = action
  byId('result').textContent = result
})
// This accelerated illustration never triggers a deployment or reads market data.
const drive = byId('drive')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const lapTime = 1500
const paths = ['inner', 'outer'].map(id => {
  const path = byId(id)
  const car = byId(id === 'inner' ? 'live-car' : 'prod-car')
  const length = path.getTotalLength()
  return fraction => {
    const point = path.getPointAtLength(length * fraction)
    car.setAttribute('cx', point.x)
    car.setAttribute('cy', point.y)
  }
})
let elapsed = 0
let started
let animation
function drawLaps(time) {
  elapsed = Math.min(time - started, lapTime * 10)
  const laps = elapsed / lapTime
  const count = Math.floor(laps)
  const progress = reducedMotion.matches ? count : laps
  paths[0](progress % 1)
  paths[1](progress / 10)
  byId('lap-count').textContent = String(count).padStart(2, '0') + ' / 10'
  if (count < 10) {
    animation = requestAnimationFrame(drawLaps)
  } else {
    animation = undefined
    elapsed = 0
    drive.textContent = 'Replay laps'
    byId('lap-status').textContent = 'PROMOTED'
    byId('race-status').textContent = 'Production now serves live build 10.'
  }
}
drive.addEventListener('click', () => {
  if (animation !== undefined) {
    cancelAnimationFrame(animation)
    animation = undefined
    drive.textContent = 'Resume'
    byId('race-status').textContent = 'Simulation paused.'
    return
  }
  drive.textContent = 'Pause'
  byId('race-status').textContent = 'Simulation · 1.5 seconds per minute'
  byId('lap-status').textContent = 'LIVE BUILDS'
  started = performance.now() - elapsed
  drawLaps(performance.now())
})
