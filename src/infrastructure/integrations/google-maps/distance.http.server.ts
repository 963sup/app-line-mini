import { coordinates } from './coordinates.ts'
import { distanceMap } from './distance-map.server.ts'
import { privateJson } from '../../http/response/private-json.server.ts'

export async function serveDistanceMap(request: Request) {
  const { searchParams } = new URL(request.url)
  const a = coordinates(searchParams.get('a') ?? '')
  const b = coordinates(searchParams.get('b') ?? '')
  if (!a || !b) return privateJson({ error: '請輸入合法座標。' }, 400)
  return distanceMap(a.join(','), b.join(','), request.signal)
}
