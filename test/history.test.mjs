import assert from 'node:assert/strict'
import test from 'node:test'
import { assets } from '../scripts/market.mjs'
import { history } from '../scripts/history.mjs'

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
