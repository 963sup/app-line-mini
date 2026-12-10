/** @publicHttpRoute /api/repository/ */
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { jsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { resourceFields } from '../../../../../core/resource/input.ts'
import {
  createRepository,
  listRepositories,
} from '../../../../../bootstrap/operations/repository/repository/repositories.server.ts'

export function repositories({ request }: { request: Request }) {
  if (request.method === 'POST') {
    return jsonEndpoint(
      request,
      (raw) => resourceFields(raw, ['ownerId', 'name']),
      (input) => withPrincipal(request, input, createRepository),
    )
  }
  return jsonEndpoint(
    request,
    (raw) => resourceFields(raw, ['ownerId']),
    (input) => withPrincipal(request, input, listRepositories),
  )
}
