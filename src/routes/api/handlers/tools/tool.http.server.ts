import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { serveDistanceMap } from '../../../../infrastructure/integrations/google-maps/distance.http.server.ts'
import { serveForecast } from '../../../../infrastructure/integrations/cwa/climate.http.server.ts'
import { recognizeContract } from '../../../../bootstrap/operations/contract/recognition.server.ts'
import { serveRecognition } from '../contract/recognition/recognition.http.server.ts'
import { privateJson } from '../../../../infrastructure/http/response/private-json.server.ts'

export async function serveToolRequest(request: Request, tool: string) {
  const response = await withPrincipal(request, tool, async (_, tool) => {
    if (request.method === 'GET' && tool === 'climate') return serveForecast(request)
    if (request.method === 'GET' && tool === 'distance') return serveDistanceMap(request)
    if (request.method === 'POST' && tool === 'recognition')
      return serveRecognition(request, recognizeContract)
    return privateJson({ error: '找不到工具。' }, 404)
  })
  return response instanceof Response
    ? response
    : privateJson({ error: '請從工作區登入後再試。' }, response.status === 'forbidden' ? 403 : 401)
}
