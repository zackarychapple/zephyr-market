import assert from 'node:assert/strict'
import test from 'node:test'
import { assets } from '../scripts/market.mjs'
import { history, timedHistory } from '../scripts/history.mjs'

const end = Date.UTC(2026,11,22)
const date = ms => new Date(end - ms).toISOString()
const version = ms => ({
  capturedAt: date(ms), build: String(ms),
  url: 'https://zackary-chapple-' + ms + '-zephyr-market-zephyr-market-abcd12345-ze.zephyrcloud.app',
  quotes: Object.fromEntries(assets.map(id => [id, { usd: 1, last_updated_at: (end - ms)/1000 }])),
})

test('the ten-minute window includes its boundary and preserves gaps', async () => {
  const previous = version(60000)
  const boundary = version(600000)
  previous.comparisons = { live: boundary }
  const older = await history(previous, date(0), async () => boundary)
  assert.deepEqual(older.map(f => f.build), ['600000','60000'])
  assert.equal(older[0].prices.bitcoin, 1)
  const next = { ...version(0), history: older }
  const records = await history(next, date(-60000), () => assert.fail('history already available'))
  assert.deepEqual(records.map(f => f.build), ['60000', '0'])
})

test('omit missing, expired, or mismatched captures', async () => {
  assert.deepEqual(await history(null, date(0)), [])
  assert.deepEqual(await history(version(600001), date(0)), [])
  const prev = version(1000)
  prev.comparisons = { live: version(2000) }
  const records = await history(prev, date(0), async () => version(3000))
  assert.deepEqual(records.map(f => f.build), ['1000'])
})
test('replay joins each measured deployment to its exact six price changes', async () => {
  const data = ms => ({
    ...version(ms),
    comparisons: { live: { changes: Object.fromEntries(assets.map(id => [id, {percent: ms / 1000}])) } },
  })
  const older = data(60000)
  const previous = data(0)
  previous.history = await history(older, date(0))
  previous.lastLap = { build: older.build, deployMs: 820 }
  const timing = { build: previous.build, deployMs: 1118 }
  const frames = await timedHistory(previous, timing, async () => older)
  assert.deepEqual(frames.map(f => [f.build, f.changes.bitcoin, f.timing.deployMs]),
    [['60000',60,820],['0',0,1118]])
  assert.equal(Object.keys(frames[0].changes).length, 6)
  const next = { ...data(-60000), history: frames }
  const replay = await timedHistory(next, timing, () => assert.fail('already measured'))
  assert.equal(replay[0].timing.deployMs, 820)
  assert.equal(replay[2].timing, null)
})
