import * as v from 'valibot'
import { requiredProviderKey } from '../../../environments/environment-server.server.ts'
import { upstream } from '../../http/request/http-upstream.server.ts'

const forecastPeriod = v.object({
  startTime: v.string(),
  endTime: v.string(),
  parameter: v.object({ parameterName: v.string() }),
})
const forecastResponse = v.object({
  records: v.optional(
    v.object({
      location: v.optional(
        v.array(
          v.object({
            locationName: v.string(),
            weatherElement: v.array(
              v.object({ elementName: v.string(), time: v.array(forecastPeriod) }),
            ),
          }),
        ),
      ),
    }),
  ),
})

export async function forecast(county: string, signal?: AbortSignal) {
  const url = new URL('https://opendata.cwa.gov.tw/api/v1/rest/datastore/F-C0032-001')
  url.search = new URLSearchParams({
    Authorization: requiredProviderKey('CWA_API_KEY'),
    locationName: county,
    elementName: 'Wx,PoP,MinT,MaxT',
  }).toString()
  const data = v.parse(forecastResponse, await (await upstream(url, { signal })).json())
  const weather = data.records?.location?.find(
    (location) => location.locationName === county,
  )?.weatherElement
  const periods = weather?.find((element) => element.elementName === 'Wx')?.time
  if (!weather || !periods?.length) throw new Error('找不到預報')
  return periods.map((period) => {
    const value = (name: string) =>
      weather
        .find((element) => element.elementName === name)
        ?.time.find((time) => time.startTime === period.startTime)?.parameter.parameterName ?? '—'
    return {
      start: period.startTime,
      end: period.endTime,
      weather: period.parameter.parameterName,
      rain: value('PoP'),
      min: value('MinT'),
      max: value('MaxT'),
    }
  })
}
