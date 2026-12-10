import { requiredProviderKey } from '../../../environments/server.server.ts'
import { upstream } from '../../http/request/upstream.server.ts'

export async function forecast(county: string) {
  const url = new URL('https://opendata.cwa.gov.tw/api/v1/rest/datastore/F-C0032-001')
  url.search = new URLSearchParams({
    Authorization: requiredProviderKey('CWA_API_KEY'),
    locationName: county,
    elementName: 'Wx,PoP,MinT,MaxT',
  }).toString()
  const data = (await (await upstream(url)).json()) as {
    records?: {
      location?: {
        weatherElement: {
          elementName: string
          time: { startTime: string; endTime: string; parameter: { parameterName: string } }[]
        }[]
      }[]
    }
  }
  const weather = data.records?.location?.[0]?.weatherElement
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
