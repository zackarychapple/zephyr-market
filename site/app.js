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

const svg = (type, attrs) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', type)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  return node
}

function trend(id, usd) {
  const end = Date.parse(snapshot.capturedAt)
  const start = end - 600000
  const points = (snapshot.history ?? []).filter(f => Date.parse(f.capturedAt) >= start)
    .map(f => [Date.parse(f.capturedAt), f.prices[id]])
  points.push([end, usd])
  const values = points.map(point => point[1])
  const low = Math.min(...values)
  const high = Math.max(...values)
  const graph = svg('svg', { viewBox: '0 0 148 32', role: 'img', 'aria-label': values.length + ' prices, low $' + low + ', high $' + high })
  const coords = points.map(([t, v]) => [3 + (t - start) / 600000 * 142, high === low ? 16 : 28 - (v - low) / (high - low) * 24])
  const color = usd > values[0] ? 'var(--green)' : usd < values[0] ? '#ff8269' : 'var(--muted)'
  for (const [i, [x, y]] of coords.entries()) {
    if (i && points[i][0] - points[i-1][0] <= 90000) {
      graph.append(svg('line', { x1: coords[i-1][0], y1: coords[i-1][1], x2: x, y2: y, stroke: color, 'stroke-width': 2 }))
    }
    graph.append(svg('circle', { cx:x, cy:y, r:i === coords.length - 1 ? 3 : 1.8, fill:color }))
  }
  const line = document.createElement('div')
  line.className = 'history-line'
  line.append(graph)
  if (points.length > 1) {
    const delta = document.createElement('span')
    delta.textContent = percentText((usd - values[0]) / values[0] * 100)
    delta.style.color = color
    delta.title = 'Change since ' + clock(points[0][0]) + ' UTC'
    line.append(delta)
  }
  return line
}

const rows = Object.entries(assets).map(([id, [ticker, decimals]]) => ({
  id, ticker, decimals, usd: snapshot.quotes[id].usd, change: comparison?.changes[id],
  repeated: comparison?.repeated?.includes(id),
}))
if (comparison) rows.sort((a, b) => Number(a.repeated) - Number(b.repeated) || b.change.percent - a.change.percent)
const repeats = rows.filter(row => row.repeated).length
if (repeats) {
  byId('feed-status').hidden = false
  byId('feed-status').textContent = repeats === rows.length
    ? 'CoinGecko returned the same six quotes. The trend shows earlier prices.'
    : 'CoinGecko repeated ' + repeats + (repeats === 1 ? ' quote.' : ' quotes.') + ' Only updated quotes are ranked.'
}
const peak = Math.max(...rows.map(row => Math.abs(row.change?.percent ?? 0)))
rows.forEach(({ id, ticker, decimals, usd, change, repeated }, i) => {
  const row = byId('prices').insertRow()
  const rank = row.insertCell()
  rank.textContent = change && !repeated ? String(i + 1).padStart(2, '0') : '—'
  if (change && !repeated) rank.className = 'rank'
  row.insertCell().textContent = ticker
  const graph = row.insertCell()
  graph.className = 'trend'
  graph.append(trend(id, usd))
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
    if (repeated) {
      bar.classList.add('repeat')
      bar.textContent = 'Same quote'
      move.className = 'repeat'
      move.textContent = '—'
      move.title = 'CoinGecko returned the previous quote of $' + price(change.previousUSD, decimals)
    } else if (direction) {
      bar.classList.add(direction)
      move.className = direction
      const meter = document.createElement('i')
      meter.style.width = (Math.abs(value) / peak * 46) + '%'
      bar.append(meter)
    }
  }
  const quote = row.insertCell()
  quote.textContent = price(usd, decimals)
  const time = document.createElement('small')
  time.textContent = clock(snapshot.quotes[id].last_updated_at * 1000)
  quote.append(time)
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
const dollars = amount => amount === null ? '—' : '$' + amount.toFixed(6)
if (snapshot.versRuns?.length) {
  const table = byId('cost-rows')
  for (const run of snapshot.versRuns) {
    const row = table.insertRow()
    const link = document.createElement('a')
    link.href = runURL(run.runId) + '/attempts/' + run.attempt
    link.textContent = new Date(run.finishedAt).toUTCString().slice(5, 25) + ' UTC ↗'
    row.insertCell().append(link)
    const values = [
      (run.runtimeMs / 1000).toFixed(2) + ' s', run.laps, dollars(run.usd.perLap), dollars(run.usd.total),
    ]
    values.forEach((value, index) => {
      const cell = row.insertCell()
      cell.dataset.label = table.closest('table').tHead.rows[0].cells[index + 1].textContent
      cell.textContent = value
    })
    if (run.networkBytes === null) row.lastElementChild.append(' *')
  }
  const missing = snapshot.versRuns.some(run => run.networkBytes === null)
  byId('cost-basis').textContent = 'Estimates use Vers list prices for 1 vCPU, 256 MiB of RAM, 2 GiB of disk and measured traffic. Credits, discounts and rounding can change the bill.' +
    (missing ? ' * Traffic data was unavailable for this run. Its estimate excludes traffic.' : '')
  byId('vers-costs').hidden = false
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
      const short = label.split(' ')[0] + ' ' + ms(duration)
      arc.textContent = span > compact.length * 10 + 28 ? compact
        : span > short.length * 9 + 20 ? short : span > 90 ? code + ' ' + duration : code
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
    ms(timing.vmReadyMs) + ' once per run.' + (timing.retryWaitMs ? ' Lap time excludes the retry wait of ' + ms(timing.retryWaitMs) + '.' : '')
  byId('lap-time').textContent = ms(total)
  const cost = frame.cost
  byId('run-cost').textContent = dollars(cost?.total ?? null)
  byId('lap-cost').textContent = dollars(cost?.perLap ?? null)
  byId('run-cost-label').textContent = cost && !cost.complete ? 'Through lap ' + cost.laps : 'Run total'
  byId('cost-scope').textContent = !cost ? 'No record for this run'
    : !cost.complete ? 'Excludes traffic'
    : cost.laps + (cost.laps === 1 ? ' lap' : ' laps') + (cost.traffic ? ' in this run' : ' · Excludes traffic')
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
// Only stable environment URLs follow releases. Version URLs always keep their own prices.
if (snapshot.origins?.[track] === location.origin) {
  const refresh = byId('refresh')
  refresh.addEventListener('click', () => location.reload())
  async function checkRelease() {
    if (document.hidden || !refresh.hidden) return
    try {
      const response = await fetch('/snapshot.json', { cache: 'no-store' })
      if (!response.ok) return
      const next = await response.json()
      if (Date.parse(next.capturedAt) <= Date.parse(snapshot.capturedAt)) return
      if (!timer && window.scrollY === 0 && document.activeElement === document.body) {
        location.reload()
      } else {
        refresh.hidden = false
      }
    } catch {
      // Keep the current build readable when the network is unavailable.
    }
  }
  setInterval(checkRelease, 30000)
  document.addEventListener('visibilitychange', checkRelease)
}
