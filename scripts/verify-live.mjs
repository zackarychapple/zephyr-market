import { setTimeout as delay } from 'node:timers/promises'
import { readFile } from 'node:fs/promises'
import { client, origin, readVersion, targets } from './zephyr.mjs'

const receipt = JSON.parse(await readFile(process.argv[2], 'utf8'))
const built = JSON.parse(await readFile('dist/snapshot.json', 'utf8'))
if (!receipt.versionUrl) throw Error('Zephyr did not return a version URL.')
const api = await client()
for (let attempt = 1; ; attempt++) {
  try {
    const { live } = await targets(api)
    if (live.url !== origin(receipt.versionUrl)) throw Error('Live Updates does not point to the new version.')
    const served = await readVersion(live)
    if (served.build !== built.build) throw Error('Zephyr serves a different build.')
    break
  } catch (error) {
    if (attempt === 6) throw error
    await delay(3000)
  }
}
console.log('Verified ' + receipt.versionUrl)
