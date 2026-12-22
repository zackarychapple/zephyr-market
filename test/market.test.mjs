import test from 'node:test'
import assert from 'node:assert/strict'
import { assets, snapshot, json, needsNewerQuotes } from '../scripts/market.mjs'
import { promote, readVersion, targets } from '../scripts/zephyr.mjs'

const now = 1800000000000
const quotes = usd => Object.fromEntries(assets.map(id => [id, { usd, last_updated_at: now/1000 }]))
const previous = (usd, versionId) => ({ ...snapshot(versionId, quotes(usd), {}, now), versionId })

test('first snapshot has no invented predecessor', () => {
  const data = snapshot('1', quotes(100), {}, now)
  assert.equal(Object.keys(data.quotes).length, 6)
  assert.deepEqual(data.comparisons, { live: null, production: null })
})

test('each environment has a separate baseline for every coin', () => {
  const prices = quotes(90)
  prices.dogecoin.usd = 0.04781708
  const live = previous(100, 'a')
  live.quotes.dogecoin.usd = 0.04782357
  const { comparisons } = snapshot('2', prices, { live, production: previous(80, 'b') }, now)
  assert.deepEqual(comparisons.live.changes.bitcoin, { previousUSD: 100, usd: -10, percent: -10 })
  assert.equal(comparisons.live.changes.dogecoin.usd, -0.00000649)
  assert.equal(comparisons.production.changes.bitcoin.percent, 12.5)
  assert.equal(Object.keys(comparisons.production.changes).length, 6)
})

test('separate repeated quotes from new quotes at an unchanged price', () => {
  const prior = previous(90, 'a')
  const current = quotes(90)
  assert.equal(needsNewerQuotes(current, prior.quotes), true)
  const repeated = snapshot('next', current, {live:prior}, now)
  assert.deepEqual(repeated.comparisons.live.repeated, assets)
  current.bitcoin.last_updated_at++
  assert.equal(needsNewerQuotes(current, prior.quotes), false)
  const live = snapshot('next', current, {live:prior}, now).comparisons.live
  assert.equal(live.changes.bitcoin.percent, 0)
  assert.deepEqual(live.repeated, assets.slice(1))
  current.solana.last_updated_at--
  assert.equal(needsNewerQuotes(current, prior.quotes), true)
})

test('invalid, stale, future and regressing quotes stop a build', () => {
  for (const value of [null, 0, -1, NaN, Infinity, '100']) {
    assert.throws(() => snapshot('x', quotes(value), {}, now), /Invalid USD/)
  }
  assert.throws(() => snapshot('x', {}, {}, now), /Invalid USD/)
  for (const offset of [601000, -61000]) {
    assert.throws(() => snapshot('x', quotes(10), {}, now+offset), /quote time/)
  }
  const old = quotes(10)
  old.solana.last_updated_at--
  assert.throws(() => snapshot('x', old, { live: previous(10, 'a') }, now), /Older quote/)
})

test('require an immutable URL and snapshot ID', async () => {
  await assert.rejects(readVersion({ snapshotId: 'v' }), /Missing Zephyr/)
  await assert.rejects(readVersion({ url: 'https://new.example.org' }), /Missing Zephyr/)
})

function fixture() {
  const env = (name, id) => ({ id: name + '-id', deployTargetName: name, deployTarget: 'environment',
    snapshot_id: id, hostUrl: name + '.example.org' })
  const state = {
    tag: { ...env('live-updates', 'new'), deployTarget: 'tag' },
    live: env('live-updates', 'new'),
    production: env('production', 'old'),
    latest: 'new',
  }
  const writes = []
  async function api(path, body) {
    if (body) {
      assert.match(path, /\/version-deploy$/)
      writes.push(body)
      state.production.snapshot_id = body.snapshot_id
      return { value: true }
    }
    if (path.endsWith('/versions-deployed')) return { entities: [state.tag, state.live, state.production] }
    assert.match(path, /^builder-public-api\/resolve[?]/)
    const query = new URLSearchParams(path.split('?')[1])
    const version = query.get('version')
    const target = version === 'production' ? state.production : state.live
    const latest = version === '*'
    return { value: { application_uid: 'zephyr-market.zephyr-market.zackarychapple',
      entity_type: latest ? 'version' : 'environment', entity_id: latest ? 'version-id' : target.id,
      default_url: 'https://' + (latest ? state.latest : target.snapshot_id) + '.example.org' } }
  }
  async function read(url) {
    assert.equal(url, 'https://new.example.org/snapshot.json')
    return snapshot('2', quotes(99), { production: previous(100, 'old') }, now)
  }
  return { api, read, writes, state }
}

test('promote the exact version once, without a rebuild', async () => {
  const { api, read, writes } = fixture()
  const timing = {}
  await promote(api, read, timing)
  assert.equal(timing.build, '2')
  assert.ok(Number.isFinite(Date.parse(timing.verifiedAt)))
  assert.ok(timing.promoteMs >= 0 && timing.verifyMs >= 0)
  const unchanged = {}
  await promote(api, read, unchanged)
  assert.deepEqual(unchanged, {})
  assert.deepEqual(writes, [{ id: 'version-id', snapshot_id: 'new',
    deployTarget: 'environment', deployTargetId: 'production-id' }])
})

test('a delayed production read does not repeat the deployment', async () => {
  const { api, read, writes, state } = fixture()
  const old = { ...state.production }
  let lag = true
  await promote(async (path, body) => {
    const response = await api(path, body)
    if (writes.length && lag && response.entities) {
      response.entities[2] = old
      lag = false
    }
    return response
  }, read)
  assert.equal(lag, false)
  assert.equal(writes.length, 1)
})

test('a stale production baseline or unavailable version blocks promotion', async () => {
  const { api, read, writes, state } = fixture()
  await assert.rejects(promote(api, async () => ({ build: 'x', comparisons: {} })), /Production changed/)
  state.latest = 'failed'
  await assert.rejects(promote(api, read), /does not match/)
  state.tag.snapshot_id = 'drift'
  await assert.rejects(targets(api), /live-updates/)
  assert.equal(writes.length, 0)
})

test('a pending approval is not a successful promotion', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 202 }))
  await assert.rejects(json('https://example.org'), /HTTP 202/)
})
