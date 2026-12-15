import { requiredProviderKey } from '../../../environments/server.server.ts'
import { upstream } from '../../http/request/upstream.server.ts'

export async function distanceMap(a: string, b: string, signal?: AbortSignal) {
  const url = new URL('https://maps.googleapis.com/maps/api/staticmap')
  url.search = new URLSearchParams([
    ['size', '560x320'],
    ['markers', 'label:A|' + a],
    ['markers', 'label:B|' + b],
    ['path', 'geodesic:true|color:0x2563ebff|weight:4|' + a + '|' + b],
    ['key', requiredProviderKey('GOOGLE_MAPS_API_KEY')],
  ]).toString()
  const response = await upstream(url, { signal })
  const type = response.headers.get('content-type')
  if (!type?.startsWith('image/') || response.headers.has('x-staticmap-api-warning'))
    throw new Error('地圖不可用')
  return new Response(response.body, {
    headers: { 'content-type': type, 'cache-control': 'private, no-store' },
  })
}

/** Carry only a validated static PNG through the private RPC, never a URL with the provider key. */
export async function repositoryMap(
  a: [number, number],
  b: [number, number],
  signal?: AbortSignal,
) {
  const image = await distanceMap(a.join(','), b.join(','), signal)
  if (image.headers.get('content-type')?.split(';')[0] !== 'image/png')
    throw new Error('Invalid map')
  return 'data:image/png;base64,' + Buffer.from(await image.arrayBuffer()).toString('base64')
}
