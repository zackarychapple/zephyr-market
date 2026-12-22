import { writeFile } from 'node:fs/promises'
import { client, origin, readVersion, targets } from './zephyr.mjs'

const { live, production } = await targets(await client())
const [previousLive, previousProduction] = await Promise.all([readVersion(live), readVersion(production)])
await writeFile(process.argv[2], JSON.stringify({
  previous: { live: previousLive, production: previousProduction },
  origins: { live: origin(live.remote_host), production: origin(production.remote_host) },
}))
