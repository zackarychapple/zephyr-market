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
  assert.match(html, /Price replay/)
  assert.match(html, /Select a recorded capture/)
  const timings = html.split('id="timings"')[1].split('</section>')[0]
  assert.match(timings, /<h3>Zephyr timing breakdown<\/h3>/)
  assert.doesNotMatch(timings, /<details|<summary/)
  assert.match(timings, /id="verifyMs"/)
  const costs = html.split('id="vers-costs"')[1].split('</section>')[0]
  assert.match(costs, /Vers cost per run/)
  assert.match(costs, /<tbody id="cost-rows"><\/tbody>/)
  assert.match(costs, /https:\/\/vers.sh\/pricing/)
})

test('the previous version link comes from Zephyr, not the snapshot body', async () => {
  const env = { snapshotId: '418', url: 'https://v418.example.org' }
  const prior = await readVersion(env, async () => ({ url: 'https://other.example.org' }))
  assert.equal(prior.url, 'https://v418.example.org')
  assert.equal(prior.versionId, '418')
})
