import { setTimeout as delay } from 'node:timers/promises'
import { json } from './market.mjs'

const app = 'zephyr-market.zephyr-market.zackarychapple'
const base = 'application/zackarychapple/zephyr-market/zephyr-market/'

export async function client() {
  if (!process.env.ZE_CI_TOKEN) throw Error('Set ZE_CI_TOKEN in GitHub Actions.')
  const { getToken } = await import('zephyr-agent')
  const token = await getToken()
  if (!token) throw Error('Zephyr authentication failed.')
  return (path, body) => json('https://api.zephyr-cloud.io/v2/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  })
}

export function origin(host) {
  const url = new URL(host.includes('://') ? host : 'https://' + host)
  if (url.protocol !== 'https:' || url.username || url.password) throw Error('Invalid version host')
  return url.origin
}

async function resolve(api, version) {
  const query = new URLSearchParams({
    name: app, version, url_mode: 'version', label_alias: String(version !== '*'),
  })
  const { value } = await api('builder-public-api/resolve?' + query)
  if (value?.application_uid !== app || !value.entity_id || !value.default_url) {
    throw Error('Missing Zephyr version for ' + version)
  }
  return value
}

// CI tokens can read deployment history and resolve labels, but cannot read dashboard routes.
export async function targets(api) {
  const { entities } = await api(base + 'versions-deployed')
  const find = (type, name) => entities.find(t => t.deployTarget === type && t.deployTargetName === name)
  const tag = find('tag', 'live-updates')
  const live = find('environment', 'live-updates')
  const production = find('environment', 'production')
  if (!live?.id || !production?.id || live.id === production.id || !live.snapshot_id ||
      !production.snapshot_id || tag?.snapshot_id !== live.snapshot_id) {
    throw Error('Check the live-updates tag and both Zephyr environments.')
  }
  async function environment(row) {
    const result = await resolve(api, row.deployTargetName)
    if (result.entity_type !== 'environment' || result.entity_id !== row.id) {
      throw Error('Unexpected Zephyr environment for ' + row.deployTargetName)
    }
    return { id: row.id, remote_host: row.hostUrl, snapshotId: row.snapshot_id, url: origin(result.default_url) }
  }
  const [a, b] = await Promise.all([environment(live), environment(production)])
  return { live: a, production: b }
}

export async function readVersion(environment, read = json) {
  if (!environment.snapshotId || !environment.url) throw Error('Missing Zephyr version')
  const data = await read(environment.url + '/snapshot.json')
  return { ...data, versionId: environment.snapshotId, url: environment.url }
}

export async function promote(api, read = json, timing = {}) {
  const { live, production } = await targets(api)
  if (live.snapshotId === production.snapshotId) return 'Production already serves this version.'
  const candidate = await readVersion(live, read)
  if (!candidate.build || candidate.comparisons?.production?.versionId !== production.snapshotId) {
    throw Error('Production changed. Wait for the next live build.')
  }
  // The resolver may fall back to a different release. Only promote an exact URL match.
  const version = await resolve(api, '*')
  if (version.entity_type !== 'version' || origin(version.default_url) !== live.url) {
    throw Error('The latest available version does not match Live Updates.')
  }
  const started = performance.now()
  const result = await api(base + 'version-deploy', {
    id: version.entity_id, snapshot_id: live.snapshotId, deployTarget: 'environment', deployTargetId: production.id,
  })
  timing.promoteMs = Math.round(performance.now() - started)
  const checking = performance.now()
  if (result.value !== true) throw Error('Zephyr did not confirm deployment.')
  // Zephyr can acknowledge the write before both read endpoints reflect the change.
  for (let attempt = 1; attempt <= 10; attempt++) {
    if (attempt > 1) await delay(2000)
    const updated = (await targets(api)).production
    if (updated.snapshotId === live.snapshotId && updated.url === live.url) {
      timing.verifyMs = Math.round(performance.now() - checking)
      timing.build = candidate.build
      timing.verifiedAt = new Date().toISOString()
      return 'Promoted ' + live.url
    }
  }
  throw Error('Production does not yet point to ' + live.url)
}
