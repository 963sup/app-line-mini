/** @publicHttpRoute /api/repositories/$ownerId/$repositoryId/actions/runs/{-$runId} */
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { jsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { resourceFields } from '../../../../../core/resource/input.ts'
import { readRepositoryActionRuns } from '../../../../../bootstrap/operations/repository/actions/action-runs.server.ts'
import { findWorkflow } from '../../../../../contexts/repository/contracts/client.ts'

export function readRunsRequest(
  request: Request,
  address: { ownerId: string; repositoryId: string; runId?: string },
) {
  return jsonEndpoint(
    request,
    () => {
      const { repositoryId } = resourceFields(address, ['repositoryId'])
      const params = new URL(request.url).searchParams
      if (params.has('runId') || params.has('repositoryId') || params.has('ownerId'))
        throw new Error('資源識別須使用路徑')
      const runId = address.runId ?? null
      if (repositoryId.includes('/') || (runId !== null && !/^[a-f0-9]{64}$/.test(runId)))
        throw new Error('無效的識別碼')
      const requested = params.get('workflow')
      const workflow = findWorkflow(requested)?.id
      if (requested !== null && (!workflow || runId !== null))
        throw new Error('無效的 Workflow 篩選')
      return { ownerId: address.ownerId, repositoryId, runId, workflow }
    },
    (input) =>
      withPrincipal(request, input, ({ subject }, query) =>
        readRepositoryActionRuns(subject, query),
      ),
  )
}
