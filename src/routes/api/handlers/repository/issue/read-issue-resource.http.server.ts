import { jsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { expectedActor } from '../../../../../core/resource/input.ts'
import { listIssuesForActor } from '../../../../../bootstrap/operations/repository/issue/list-issues.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import {
  parseIssueResource,
  type IssueResource,
} from '../../../../../contexts/repository/contracts/operations/issue/issue-resource.ts'

export function readIssueResource(request: Request, resource: IssueResource) {
  return jsonEndpoint(
    request,
    (query) => {
      const fields = Object(query)
      if (
        'ownerId' in fields ||
        'repositoryId' in fields ||
        'issueNumber' in fields ||
        'detailNumber' in fields
      )
        throw new Error('資源識別須使用路徑')
      const { ownerId, repositoryId, issueNumber: detailNumber } = parseIssueResource(resource)
      return { ...expectedActor(query), ownerId, repositoryId, detailNumber }
    },
    (input) =>
      withPrincipal(request, input, async (actor, fields) => {
        const result = await listIssuesForActor(actor, fields)
        if (!('issues' in result) || fields.detailNumber === undefined) return result
        const issues = result.issues.filter((issue) => issue.number === fields.detailNumber)
        return issues.length ? { ...result, issues } : { status: 'not-found' }
      }),
  )
}
