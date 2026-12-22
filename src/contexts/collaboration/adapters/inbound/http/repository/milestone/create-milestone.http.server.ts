import { projectMilestone } from '../issue/issue-resource.http.server.ts'
import { publicUsernamesForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  manageMilestonesForActor,
  readMilestonesForActor,
} from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { createMilestoneContract } from '../../../../../contracts/repository-milestone-create-milestone.contract.ts'
import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'

export async function POST({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(request, createMilestoneContract, (input) =>
    httpResult(
      withPrincipal(request, input, async (actor) => {
        const scope = { ...params, subject: actor.subject }
        const result = await manageMilestonesForActor(actor, {
          ...scope,
          id: input.requestId,
          action: 'create',
          version: 0,
          title: input.title,
          description: input.description,
          dueOn: input.due_on,
        })
        if (result.status !== 'ok') return result
        const list = await readMilestonesForActor(actor, scope)
        if (list.status !== 'ok') return list
        const row = list.milestones.find((item) => item.id === input.requestId)
        if (!row || row.version !== 1) return { status: 'conflict' as const }
        const names = await publicUsernamesForActor(actor, [row.createdBy])
        return { status: 'ok' as const, ...projectMilestone(request, route, row, names) }
      }),
    ),
  )
}
