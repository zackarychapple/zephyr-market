import { assets, json, validate } from './market.mjs'

const windowMs = 600_000

function frame(data) {
  return {
    build: data.build, capturedAt: data.capturedAt, url: data.url,
    prices: Object.fromEntries(assets.map(asset => [asset, data.quotes[asset].usd])),
  }
}

function isVersion(url) {
  return /^https:\/\/[a-z0-9-]+-zephyr-market-zephyr-market-[a-z0-9-]+-ze\.zephyrcloud\.app$/.test(url)
}

export async function history(previous, capturedAt, read = json) {
  const end = Date.parse(capturedAt)
  const start = end - windowMs
  const records = []
  let cursor = previous
  // Older releases have only a predecessor link. Stop once a release carries its own history.
  while (cursor && records.length < 30) {
    const time = Date.parse(cursor.capturedAt)
    if (!(time >= start && time < end) || !isVersion(cursor.url)) break
    if (records.length && time >= Date.parse(records[0].capturedAt)) break
    records.unshift(frame(cursor))
    if (Array.isArray(cursor.history)) {
      const prior = cursor.history.filter(record => {
        const at = Date.parse(record?.capturedAt)
        return at >= start && at < time && isVersion(record.url) &&
          assets.every(id => Number.isFinite(record.prices?.[id]) && record.prices[id] > 0)
      })
      return [...prior, ...records].slice(-30)
    }
    const link = cursor.comparisons?.live
    if (!isVersion(link?.url)) break
    try {
      const older = await read(link.url + '/snapshot.json')
      if (older.build !== link.build) break
      validate(older.quotes, Date.parse(older.capturedAt))
      cursor = { ...older, url: link.url }
    } catch {
      console.warn('An earlier live capture is unavailable. Replay starts at the next capture.')
      break
    }
  }
  return records
}
