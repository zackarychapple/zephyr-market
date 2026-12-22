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
// Replay completed releases. A build cannot record its own final deployment time.
const measured = (snapshot.history ?? []).filter(frame => {
  const t = frame.timing
  return t?.build === frame.build && frame.changes &&
    [t.execMs, t.requestMs, t.vmReadyMs, t.cliMs, t.verifyMs, t.deployMs].every(Number.isFinite) && t.cliMs >= t.deployMs
})
const latest = measured.at(-1)
const end = Date.parse(latest?.capturedAt ?? snapshot.capturedAt)
const start = end - 600000
const frames = measured.filter(frame => Date.parse(frame.capturedAt) >= start)
const seek = byId('seek')
const drive = byId('drive')
const last = frames.length - 1
let selected = 'bitcoin'
let timer
const ms = value => value.toLocaleString('en-US') + ' ms'
const svg = (type, attrs) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', type)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  return node
}

function drawTrack(name, trackId, parts) {
  const track = byId(trackId)
  const ring = byId(name + '-sectors')
  const key = byId(name + '-key')
  ring.replaceChildren()
  key.replaceChildren()
  const total = parts.reduce((sum, part) => sum + part[2], 0)
  const length = track.getTotalLength()
  let offset = 0
  for (const [code, label, duration, color] of parts) {
    const span = total ? length * duration / total : 0
    const group = svg('g', {})
    const title = svg('title', {})
    title.textContent = label + ' · ' + ms(duration)
    const stroke = svg('use', {
      href: '#' + trackId, stroke: color, fill: 'none', 'stroke-width': 31,
      'stroke-dasharray': Math.max(0, span - 3) + ' ' + length, 'stroke-dashoffset': -offset,
    })
    group.append(title, stroke)
    if (span > 36) {
      // Reverse the path along the lower straight so its text stays upright.
      const middle = offset + span / 2
      const reverse = track.getPointAtLength(middle).y > 128
      const text = svg('text', { 'text-anchor': 'middle', 'font-weight': 800, 'font-size': 17, fill: 'white', dy: 6 })
      const arc = svg('textPath', {
        href: '#' + trackId + (reverse ? '-back' : ''),
        startOffset: reverse ? length - middle : middle,
      })
      const compact = [code, label.split(' ')[0], ms(duration)].join(' ')
      arc.textContent = span > compact.length * 10 + 28 ? compact : span > 132 ? code + ' · ' + ms(duration) : code
      text.append(arc)
      group.append(text)
    }
    ring.append(group)
    offset += span
    const row = document.createElement('div')
    row.className = 'sector'
    const badge = document.createElement('b')
    badge.style.backgroundColor = color
    badge.textContent = code
    const value = document.createElement('strong')
    value.textContent = ms(duration)
    row.append(badge, label, value)
    key.append(row)
    for (const node of [row, group]) {
      node.addEventListener('pointerenter', () => {
        stroke.setAttribute('stroke-width', 37)
        row.classList.add('highlight')
      })
      node.addEventListener('pointerleave', () => {
        stroke.setAttribute('stroke-width', 31)
        row.classList.remove('highlight')
      })
    }
  }
  return total
}

const promotion = snapshot.promotion
if (promotion) {
  const total = drawTrack('production', 'outer', [
    ['A', 'Promote version', promotion.promoteMs, '#922616'],
    ['B', 'Verify production', promotion.verifyMs, '#ce3522'],
  ])
  const log = byId('production-log')
  log.textContent = 'Verified ' + clock(promotion.verifiedAt) + ' UTC · ' + ms(total) + ' · CI log ↗'
  log.href = runURL(promotion.runId)
  log.hidden = false
} else {
  byId('production-key').textContent = 'No promotion time was recorded for this run.'
}

const cells = Object.entries(assets).map(([id, [ticker, decimals]]) => {
  const row = byId('moves').insertRow()
  const pick = document.createElement('button')
  pick.type = 'button'
  pick.textContent = ticker
  pick.setAttribute('aria-label', 'Follow ' + ticker + ' on the track')
  pick.addEventListener('click', () => {
    selected = id
    selectFrame(Number(seek.value))
  })
  row.insertCell().append(pick)
  const usd = row.insertCell()
  const change = row.insertCell()
  return frame => {
    const delta = frame.changes[id]
    pick.setAttribute('aria-pressed', String(selected === id))
    usd.textContent = price(frame.prices[id], decimals)
    change.textContent = percentText(delta)
    change.className = delta > 0 ? 'up' : delta < 0 ? 'down' : ''
  }
})
function selectFrame(index) {
  const frame = frames[index]
  seek.value = index
  const time = clock(frame.capturedAt)
  const timing = frame.timing
  const total = drawTrack('live', 'inner', [
    ['1', 'Vers execution', timing.execMs, '#155872'],
    ['2', 'Zephyr deploy', timing.deployMs, '#171819'],
    ['3', 'CLI overhead', timing.cliMs - timing.deployMs, '#525b70'],
    ['4', 'Verify live', timing.verifyMs, '#17644d'],
  ])
  byId('exec-detail').textContent = 'Vers includes ' + ms(timing.requestMs) + ' for CoinGecko. VM startup took ' +
    ms(timing.vmReadyMs) + ' once per run.'
  byId('lap-time').textContent = ms(total)
  const delta = frame.changes[selected]
  byId('change-title').textContent = assets[selected][0] + ' PRICE CHANGE'
  byId('lap-delta').textContent = percentText(delta)
  byId('lap-delta').setAttribute('fill', delta > 0 ? '#24733c' : delta < 0 ? '#b02c1a' : '#171819')
  byId('lap-coin').textContent = assets[selected][0] + ' · ' + time + ' UTC'
  byId('lap-count').textContent = 'Lap ' + (index + 1) + ' of ' + frames.length
  const gap = index && Math.round((Date.parse(frame.capturedAt) - Date.parse(frames[index - 1].capturedAt)) / 1000)
  byId('race-status').textContent = gap ? '+' + gap + 's since last lap' : 'First recorded lap'
  seek.setAttribute('aria-valuetext', byId('lap-count').textContent + ' at ' + time + ' UTC')
  byId('open-frame').href = frame.url + '/?track=live'
  byId('open-frame').textContent = 'Open version ↗'
  for (const update of cells) update(frame)
}
function pause() {
  clearInterval(timer)
  timer = undefined
  drive.textContent = Number(seek.value) === last ? 'Replay' : 'Play'
}
function play() {
  if (last < 1) return
  pause()
  if (Number(seek.value) === last) selectFrame(0)
  drive.textContent = 'Pause'
  timer = setInterval(() => {
    selectFrame(Number(seek.value) + 1)
    if (Number(seek.value) === last) pause()
  }, 2400)
}
if (latest) {
  byId('window').textContent = clock(start) + ' – ' + clock(end) + ' UTC · ' + frames.length +
    (last ? ' timed laps' : ' timed lap') + ' · Select an asset to follow its price.'
  seek.max = last
  seek.disabled = drive.disabled = !last
  if (!last) byId('replay').textContent = 'View lap'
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
} else {
  byId('how').hidden = true
  byId('replay').hidden = true
}
