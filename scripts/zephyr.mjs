import { json } from './market.mjs'

export async function client() {
  if (!process.env.ZE_CI_TOKEN) throw Error('Set ZE_CI_TOKEN in GitHub Actions.')
  const { getToken } = await import('zephyr-agent')
  const token = await getToken()
  if (!token) throw Error('Zephyr authentication failed.')
  const base = 'https://api.zephyr-cloud.io/v2/application/zackarychapple/zephyr-market/zephyr-market/'
  return (path, body) => json(base + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  })
}

export async function targets(api) {
  const [tag, live, production] = await Promise.all(
    ['tags/live-updates', 'environment/live-updates', 'environment/production']
      .map(async path => (await api(path)).value)
  )
  if (!live.id || !production.id || live.id === production.id ||
      live.name !== 'live-updates' || production.name !== 'production' ||
      tag.name !== 'live-updates' || tag.applicationVersionId !== live.applicationVersionId) {
    throw Error('Check the live-updates tag and both Zephyr environments.')
  }
  return { live, production }
}

export function origin(host) {
  const url = new URL(host.includes('://') ? host : 'https://' + host)
  if (url.protocol !== 'https:' || url.username || url.password) throw Error('Invalid version host')
  return url.origin
}

export async function readVersion(environment, read = json) {
  if (environment.applicationVersionId === null) return null
  const version = environment.version
  if (!version?.id || version.id !== environment.applicationVersionId) throw Error('Missing Zephyr version')
  const url = origin(version.remote_host)
  const data = await read(url + '/snapshot.json')
  return { ...data, versionId: version.id, url }
}

export async function promote(api, read = json) {
  const { live, production } = await targets(api)
  const id = live.applicationVersionId
  if (!id) throw Error('Live Updates has no version.')
  if (id === production.applicationVersionId) return 'Production already serves this version.'
  const candidate = await readVersion(live, read)
  if (!candidate.build || !candidate.comparisons ||
      (candidate.comparisons.production?.versionId ?? null) !== production.applicationVersionId) {
    throw Error('Production changed. Wait for the next live build.')
  }
  const version = await api('versions/' + encodeURIComponent(id))
  if (version.id !== id || !version.snapshot_id || version.status !== 'available') {
    throw Error('The live version is unavailable.')
  }
  const result = await api('version-deploy', {
    id, snapshot_id: version.snapshot_id, deployTarget: 'environment', deployTargetId: production.id,
  })
  if (result.value !== true) throw Error('Zephyr did not confirm deployment.')
  const updated = (await api('environment/production')).value
  if (updated.applicationVersionId !== id) throw Error('Production does not yet point to ' + id)
  return 'Promoted Zephyr version ' + id
}
