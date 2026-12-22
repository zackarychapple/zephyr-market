import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { previousTiming, promotionTiming, timingSummary, zephyrTimes } from '../scripts/timing.mjs'

test('parse Zephyr timers separately even when uploads overlap', () => {
  const log = [
    ' ZEPHYR   (3/3 assets uploaded in 258ms, 25.34kb)',
    ' ZEPHYR   Uploaded ci snapshot in 309ms',
    " ZEPHYR   Deployed to Zephyr's edge in \x1b[33m1374\x1b[0mms.",
    ' ZEPHYR   Updated 4 targets in 1036ms',
  ].join('\n')
  assert.deepEqual(zephyrTimes(log), {
    assetUploadMs: 258, snapshotUploadMs: 309, deployMs: 1374, targetUpdateMs: 1036,
  })
  assert.equal(zephyrTimes('Uploaded ci snapshot in 250ms').deployMs, null)
})

test('summary preserves measured zero and distinguishes missing values', () => {
  assert.match(timingSummary({build: '123-1-1', vmReadyMs: 0}), /\| 123-1-1 \| 0 \| —/)
  assert.doesNotMatch(timingSummary({build: '123-1-2'}), /###/)
})

test('publish only whitelisted times for the previous live build', async t => {
  const path = await mkdtemp(join(tmpdir(), 'lap-'))
  t.after(() => rm(path, {recursive: true, force: true}))
  const file = join(path, 'lap.json')
  assert.equal(await previousTiming(file, '123-1-1'), null)
  await writeFile(file, JSON.stringify({build:'123-1-1', deployMs: 938, execMs: -4, extra: 'ignore'}))
  assert.equal(await previousTiming(file, '123-1-2'), null)
  const result = await previousTiming(file, '123-1-1')
  assert.equal(result.deployMs, 938)
  assert.equal(result.execMs, null)
  assert.equal(result.extra, undefined)
})
test('production measurements require a complete verified record', async t => {
  const path = await mkdtemp(join(tmpdir(), 'promotion-'))
  t.after(() => rm(path, {recursive: true, force: true}))
  const file = join(path, 'promotion.json')
  const record = {build:'123-1-1', runId:'456', verifiedAt:new Date().toISOString(), promoteMs:100, verifyMs:900}
  await writeFile(file, JSON.stringify({...record, extra: 'ignore'}))
  assert.deepEqual(await promotionTiming(file),record)
  await writeFile(file, JSON.stringify({...record, verifyMs:null}))
  assert.equal(await promotionTiming(file),null)
})
