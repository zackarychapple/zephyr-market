import test from 'node:test'
import assert from 'node:assert/strict'
import { render } from '../scripts/render.mjs'
import { readVersion } from '../scripts/zephyr.mjs'

test('Pit Lane embeds one snapshot without a runtime market request', async () => {
  const data = { build: '42', comments: '</script><b>unexpected</b>' }
  const html = await render(data)
  const payload = html.match(/id="snapshot">(.+?)<\/script>/)[1]
  assert.deepEqual(JSON.parse(payload), data)
  assert.doesNotMatch(html, /<b>unexpected|api\.coingecko\.com|<!-- snapshot -->|\/\* (styles|behavior) \*\//)
  assert.match(html, /Inside Zephyr/)
  assert.match(html, /live-updates/)
  assert.match(html, /01 min<\/span>Inner loop · Live Updates/)
  assert.match(html, /10 min<\/span>Outer loop · Production/)
  assert.match(html, /Run 10 laps/)
})

test('the previous version link comes from Zephyr, not the snapshot body', async () => {
  const env = { snapshotId: '418', url: 'https://v418.example.org' }
  const prior = await readVersion(env, async () => ({ url: 'https://other.example.org' }))
  assert.equal(prior.url, 'https://v418.example.org')
  assert.equal(prior.versionId, '418')
})
