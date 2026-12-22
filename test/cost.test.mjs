import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { costForLap, estimateCost, recordCost, recentRuns } from '../scripts/cost.mjs'

test('replay matches the run and attempt and replaces partial cost after deletion', () => {
  const build = '912-2-2'
  const frame = { build, timing: { build, vmElapsedMs: 65000 } }
  const usage = { runtimeMs: 125000, networkBytes: 50000, laps: 3 }
  const run = { ...usage, runId: '912', attempt: '2', usd: estimateCost(usage) }
  const partial = costForLap(frame, [{ ...run, attempt: '1' }, { ...run, runId: '91' }])
  assert.equal(partial.complete, false)
  assert.equal(partial.traffic, false)
  assert.equal(partial.total, estimateCost({runtimeMs:65000, networkBytes:null, laps:2}).total)
  assert.equal(partial.perLap, partial.total / 2)
  const final = costForLap({ ...frame, cost: partial }, [run])
  assert.deepEqual(final, { total:run.usd.total, perLap:run.usd.perLap, laps:3, complete:true, traffic:true })
  assert.deepEqual(costForLap({ ...frame, cost: final }, []), final)
  assert.equal(costForLap({build, timing:{build}}, []), null)
  assert.equal(costForLap({build, timing:{build:'912-1-2'}}, [run]), null)
})

test('one VM bills elapsed time once regardless of the number of laps', () => {
  const usage = { runtimeMs: 3600000, networkBytes: 1000000000, laps: 10 }
  const cost = estimateCost(usage)
  assert.equal(cost.cpu, 0.04)
  assert.equal(cost.memory, 0.0025)
  assert.equal(cost.disk, 0.2 / 730)
  assert.equal(cost.network, 0.09)
  assert.equal(cost.perLap, cost.total / 10)
  assert.equal(estimateCost({ ...usage, laps: 1 }).total, cost.total)
})

test('sub-cent runs, missing network data and zero verified laps remain distinct', () => {
  const usage = { runtimeMs: 30000, networkBytes: null, laps: 0 }
  const cost = estimateCost(usage)
  assert.equal(cost.network, null)
  assert.equal(cost.total.toFixed(5), '0.00036')
  assert.equal(cost.perLap, null)
  assert.equal(estimateCost({...usage, networkBytes:0}).network, 0)
  assert.throws(() => estimateCost({ ...usage, runtimeMs: -1 }))
  assert.throws(() => estimateCost({ ...usage, networkBytes: NaN }))
})

test('cleanup counts only this attempt and retains five sanitized estimates', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'vers-run-'))
  t.after(() => rm(temp, {recursive:true, force:true}))
  const original = process.env
  t.after(() => { process.env = original })
  process.env = { ...original, RUNNER_TEMP: temp, GITHUB_RUN_ID: '123', GITHUB_RUN_ATTEMPT: '2',
    GITHUB_STEP_SUMMARY: join(temp, 'summary') }
  t.mock.method(console, 'log', () => {})
  const file = join(temp, 'vers-costs.json')
  const lap = join(temp, 'last-lap.json')
  const usage = { runtimeMs: 80000, networkBytes: 4000, finishedAt: new Date().toISOString() }
  await writeFile(lap, JSON.stringify({build:'123-1-10'}))
  await recordCost(usage)
  assert.equal((await recentRuns(file))[0].laps, 0)
  for (let run=124;run<130;run++) {
    process.env.GITHUB_RUN_ID = String(run)
    await writeFile(lap, JSON.stringify({build:run+'-2-4'}))
    await recordCost(usage)
  }
  const records = await recentRuns(file)
  assert.equal(records.length, 5)
  assert.equal(records[0].laps, 4)
  assert.equal(records[0].runId, '129')
  assert.match(await readFile(process.env.GITHUB_STEP_SUMMARY,'utf8'), /4 verified live laps/)
  await writeFile(file, JSON.stringify([{...records[0], key:'ignore', usd:{...records[0].usd, private:true}}]))
  assert.deepEqual(await recentRuns(file), [records[0]])
})
