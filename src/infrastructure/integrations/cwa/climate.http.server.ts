import { forecast } from './forecast.server.ts'
import { privateJson } from '../../http/response/private-json.server.ts'

export async function serveForecast(request: Request) {
  const { searchParams } = new URL(request.url)
  const county = searchParams.get('county')
  if (!county || !/^[\p{L}]{2,8}$/u.test(county)) return privateJson({ error: '請選擇縣市。' }, 400)
  return privateJson({ periods: await forecast(county, request.signal) })
}
