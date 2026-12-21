import { client, promote } from './zephyr.mjs'

console.log(await promote(await client()))
