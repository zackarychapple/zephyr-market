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
const label = track === 'live' ? 'Live Updates' : 'Production'
const clock = date => new Date(date).toISOString().slice(11, 19)
const runURL = build => 'https://github.com/zackarychapple/zephyr-market/actions/runs/' + build.split('-')[0]
if (snapshot.origins) {
  for (const name of tracks) byId(name).href = snapshot.origins[name]
  for (const [id, url] of [['live-target', snapshot.origins.live], ['prod-target', snapshot.origins.production], ['run', runURL(snapshot.build)]]) {
    byId(id).href = url
    byId(id).hidden = false
  }
}
byId(track).setAttribute('aria-current', 'page')
byId('baseline').textContent = comparison
  ? label + ' · Change since ' + clock(comparison.capturedAt) + ' UTC'
  : label + ' · First snapshot'
const timestamp = byId('captured')
timestamp.dateTime = snapshot.capturedAt
timestamp.textContent = new Date(snapshot.capturedAt).toUTCString().slice(5, 25) + ' UTC'

function percentText(value) {
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  const percent = Math.abs(value)
  return sign + (percent && percent < 0.001 ? '<0.001' : percent.toFixed(3)) + '%'
}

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
    move.textContent = percentText(value)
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

const lap = snapshot.lastLap
if (lap && lap.build === snapshot.comparisons.live?.build) {
  const run = byId('timing-run')
  run.href = runURL(lap.build)
  run.textContent = clock(snapshot.comparisons.live.capturedAt) + ' UTC · CI log ↗'
  for (const id of ['vmReadyMs', 'execMs', 'requestMs', 'deployMs', 'assetUploadMs',
    'snapshotUploadMs', 'targetUpdateMs', 'cliMs', 'verifyMs']) {
    byId(id).textContent = Number.isFinite(lap[id]) ? lap[id].toLocaleString('en-US') + ' ms' : 'Unavailable'
  }
  byId('timings').hidden = false
  byId('timing-link').hidden = false
}
const frames = [...(snapshot.history ?? []), {
  capturedAt: snapshot.capturedAt,
  prices: Object.fromEntries(Object.keys(assets).map(id => [id, snapshot.quotes[id].usd])),
}]
const end = Date.parse(snapshot.capturedAt)
const start = end - 600000
const first = frames[0]
const last = frames.length - 1
const seek = byId('seek')
const drive = byId('drive')
const openFrame = byId('open-frame')
const frameTime = frame => Date.parse(frame.capturedAt)
const gaps = frames.slice(1).filter((frame, i) => frameTime(frame) - frameTime(frames[i]) > 90000)
byId('window').textContent = clock(start) + ' – ' + clock(end) + ' UTC · ' + frames.length +
  (last ? ' live captures' : ' live capture') + (gaps.length ? ' · Gaps over 90 seconds' : '')
byId('change-base').textContent = last ? 'Change since ' + clock(first.capturedAt) + ' UTC' : 'First capture in this window'
seek.max = last
seek.disabled = drive.disabled = !last
if (!last) byId('replay').textContent = 'View capture'

function place(marker, loop, time) {
  const path = byId(loop)
  const position = (time - start) / (end - start)
  const point = path.getPointAtLength(position * path.getTotalLength())
  marker.setAttribute('cx', point.x)
  marker.setAttribute('cy', point.y)
}
for (const frame of frames) {
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
  dot.setAttribute('r', '6')
  place(dot, 'inner', frameTime(frame))
  byId('dots').append(dot)
}
const prodTime = Date.parse(snapshot.comparisons.production?.capturedAt)
if (prodTime >= start && prodTime <= end) {
  place(byId('prod-car'), 'outer', prodTime)
  byId('prod-car').setAttribute('visibility', 'visible')
}

const cells = Object.entries(assets).map(([id, [ticker, decimals]]) => {
  const row = byId('moves').insertRow()
  row.insertCell().textContent = ticker
  const usd = row.insertCell()
  const change = row.insertCell()
  return (frame, index) => {
    const value = frame.prices[id]
    const base = first.prices[id]
    usd.textContent = price(value, decimals)
    change.textContent = index ? percentText((value - base) / base * 100) : '—'
    change.className = value > base ? 'up' : value < base ? 'down' : ''
  }
})
let timer
function selectFrame(index) {
  const frame = frames[index]
  seek.value = index
  const time = clock(frame.capturedAt)
  byId('lap-count').textContent = time
  const gap = index && Math.round((frameTime(frame) - frameTime(frames[index - 1])) / 1000)
  const status = 'Capture ' + (index + 1) + ' of ' + frames.length + (gap > 90 ? ' · ' + gap + 's gap' : '')
  byId('race-status').textContent = status
  seek.setAttribute('aria-valuetext', status + ' at ' + time + ' UTC')
  openFrame.href = frame.url ? frame.url + '/?track=live' : '#leaderboard'
  openFrame.textContent = frame.url ? 'Open version ↗' : 'Latest prices ↑'
  place(byId('live-car'), 'inner', frameTime(frame))
  for (const update of cells) update(frame, index)
}
function pause() {
  clearInterval(timer)
  timer = undefined
  drive.textContent = Number(seek.value) === last ? 'Replay' : 'Play'
}
function play() {
  if (!last) return
  pause()
  if (Number(seek.value) === last) selectFrame(0)
  drive.textContent = 'Pause'
  timer = setInterval(() => {
    selectFrame(Number(seek.value) + 1)
    if (Number(seek.value) === last) pause()
  }, 1800)
}
seek.addEventListener('input', () => {
  pause()
  selectFrame(Number(seek.value))
})
drive.addEventListener('click', () => timer ? pause() : play())
byId('replay').addEventListener('click', () => {
  selectFrame(0)
  play()
})
selectFrame(last)
