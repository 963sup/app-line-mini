import { withPrincipal } from './auth.server.ts'
import { serveDistanceMap } from '../integrations/google-maps/distance.http.server.ts'
import { serveForecast } from '../integrations/cwa/climate.http.server.ts'
import { serveRecognition } from '../integrations/openai/recognition.http.server.ts'
import { privateJson } from '../integrations/http/private-json.server.ts'

export async function serveToolRequest(request: Request, tool: string) {
  const response = await withPrincipal(request, tool, async (_, tool) => {
    if (request.method === 'GET' && tool === 'climate') return serveForecast(request)
    if (request.method === 'GET' && tool === 'distance') return serveDistanceMap(request)
    if (request.method === 'POST' && tool === 'recognition') return serveRecognition(request)
    return privateJson({ error: '找不到工具。' }, 404)
  })
  return response instanceof Response
    ? response
    : privateJson(
        { error: '請從工作區登入後再試。' },
        response.status === 'forbidden' ? 403 : 401,
      )
}
