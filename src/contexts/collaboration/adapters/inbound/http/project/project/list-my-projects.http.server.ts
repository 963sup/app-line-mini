/** @publicHttpRoute /api/projects/boards */
import { contractJsonEndpoint } from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { listMyProjectsContract } from '../../../../../contracts/project-list-my-projects.contract.ts'
import { listMyProjectsForActor } from '../../../../../../../bootstrap/operations/project/project-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export function GET({ request }: { request: Request }) {
  return contractJsonEndpoint(
    request,
    listMyProjectsContract,
    (data) => withPrincipal(request, data, listMyProjectsForActor),
    {},
    () => {
      const query = new URL(request.url).searchParams
      const input: Record<string, unknown> = {}
      for (const [key, value] of query) {
        if (
          Object.hasOwn(input, key) ||
          !['projectNumber', 'graph', 'summaryOnly', 'organizationId', 'expectedSubject'].includes(
            key,
          )
        )
          throw Error('Invalid query')
        input[key] =
          key === 'projectNumber' && /^[1-9][0-9]*$/.test(value)
            ? Number(value)
            : (key === 'graph' || key === 'summaryOnly') && value === 'true'
              ? true
              : value
      }
      return input
    },
  )
}
