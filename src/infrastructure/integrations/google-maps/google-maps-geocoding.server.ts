import * as v from 'valibot'
import { requiredProviderKey } from '../../../environments/environment-server.server.ts'
import { upstream } from '../../http/request/http-upstream.server.ts'

const result = v.object({
  partial_match: v.optional(v.boolean()),
  geometry: v.object({
    location: v.object({
      lat: v.pipe(v.number(), v.minValue(-90), v.maxValue(90)),
      lng: v.pipe(v.number(), v.minValue(-180), v.maxValue(180)),
    }),
  }),
  address_components: v.array(
    v.object({ long_name: v.string(), short_name: v.string(), types: v.array(v.string()) }),
  ),
})
async function lookup(params: { address: string } | { latlng: string }, signal?: AbortSignal) {
  const url = new URL('https://maps.googleapis.com/maps/api/geocode/json')
  url.search = new URLSearchParams({
    ...params,
    language: 'zh-TW',
    key: requiredProviderKey('GOOGLE_MAPS_API_KEY'),
  }).toString()
  const data = v.parse(
    v.object({ status: v.string(), results: v.array(result) }),
    await (await upstream(url, { signal })).json(),
  )
  if (data.status === 'ZERO_RESULTS') return []
  if (data.status !== 'OK') throw new Error('Geocoding unavailable')
  return data.results
}

/** A unique complete match may be used for a distance estimate only. */
export async function geocodeSite(
  address: string,
  signal?: AbortSignal,
): Promise<[number, number] | undefined> {
  const results = await lookup({ address }, signal)
  if (results.length !== 1 || results[0].partial_match) return
  const { lat, lng } = results[0].geometry.location
  return [lat, lng]
}

/** Return only Taiwanese administrative names, never a provider's guessed default county. */
export async function reverseSite(point: [number, number], signal?: AbortSignal) {
  const results = await lookup({ latlng: point.join(',') }, signal)
  return results.flatMap(({ address_components: parts }) =>
    parts.some((p) => p.types.includes('country') && p.short_name === 'TW')
      ? parts
          .filter((p) =>
            p.types.some((t) =>
              ['administrative_area_level_1', 'administrative_area_level_2', 'locality'].includes(
                t,
              ),
            ),
          )
          .map((p) => p.long_name)
      : [],
  )
}
