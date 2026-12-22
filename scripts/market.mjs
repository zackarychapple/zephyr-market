export const assets = ['bitcoin', 'ethereum', 'solana', 'ripple', 'dogecoin', 'cardano']
export const priceURL = new URL('https://api.coingecko.com/api/v3/simple/price')
priceURL.search = new URLSearchParams({
  ids: assets.join(','), vs_currencies: 'usd', precision: 'full', include_last_updated_at: 'true',
})

export async function json(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(15000), redirect: 'error' })
  if (response.status !== 200) throw Error(`${url} returned HTTP ${response.status}`)
  return response.json()
}

export function validate(quotes, now) {
  for (const id of assets) {
    const quote = quotes?.[id]
    if (!Number.isFinite(quote?.usd) || quote.usd <= 0 || !Number.isSafeInteger(quote.last_updated_at)) {
      throw Error('Invalid USD quote for ' + id)
    }
    const age = now / 1000 - quote.last_updated_at
    if (age > 600 || age < -60) throw Error('Unexpected quote time for ' + id)
  }
}

export function needsNewerQuotes(quotes, previous) {
  if (!previous) return false
  return assets.every(id => quotes[id].last_updated_at <= previous[id].last_updated_at) ||
    assets.some(id => quotes[id].last_updated_at < previous[id].last_updated_at)
}

export function snapshot(build, quotes, previous, now = Date.now()) {
  validate(quotes, now)
  const comparisons = {}
  for (const channel of ['live', 'production']) {
    const prior = previous[channel]
    if (!prior) {
      comparisons[channel] = null
      continue
    }
    if (!prior.build || !prior.versionId || !Number.isFinite(Date.parse(prior.capturedAt))) {
      throw Error('Invalid predecessor for ' + channel)
    }
    validate(prior.quotes, Date.parse(prior.capturedAt))
    const changes = {}
    for (const id of assets) {
      const old = prior.quotes[id]
      if (quotes[id].last_updated_at < old.last_updated_at) throw Error('Older quote for ' + id)
      const delta = quotes[id].usd - old.usd
      changes[id] = { previousUSD: old.usd, usd: Number(delta.toFixed(12)), percent: delta / old.usd * 100 }
    }
    const repeated = assets.filter(id => quotes[id].last_updated_at === prior.quotes[id].last_updated_at &&
      quotes[id].usd === prior.quotes[id].usd)
    comparisons[channel] = { versionId: prior.versionId, build: prior.build, changes, repeated }
  }
  return { build, capturedAt: new Date(now).toISOString(), quotes, comparisons }
}
