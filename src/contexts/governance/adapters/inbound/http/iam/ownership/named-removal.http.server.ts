import { deleteTeamContract } from '../../../../../contracts/organization-team-delete-team.contract.ts'
import { deleteOrganizationContract } from '../../../../../contracts/organization-ownership-delete-organization.contract.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { removalPrecondition } from '../../../../../../../infrastructure/http/request/http-removal-precondition.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  manageOwnersForActor,
  manageTeamsForActor,
  resolveUsernameForActor,
  slugsForActor,
} from '../../../../../../../bootstrap/operations/account/account-public.server.ts'

const missing = { status: 'not-found' } as const

/** @publicHttpRoute /api/orgs/$org */
export function deleteOrganization({
  request,
  params,
}: {
  request: Request
  params: { org: string }
}) {
  return contractJsonEndpoint(
    request,
    deleteOrganizationContract,
    (data) =>
      httpResult(
        withPrincipal(request, data, async (actor, input) => {
          const org = await resolveUsernameForActor(actor, {
            subject: actor.subject,
            username: input.org,
          })
          if (org.status !== 'current' || org.target.kind !== 'Organization') return missing
          return manageOwnersForActor(actor, {
            action: 'delete',
            accountId: org.target.id,
            expectedVersion: input.expectedVersion,
          })
        }),
      ),
    { 'last-owner': 409 },
    (body) => ({ ...params, expectedVersion: removalPrecondition(request, body) }),
  )
}

/** @publicHttpRoute /api/orgs/$org/teams/$team_slug */
export function deleteTeam({
  request,
  params,
}: {
  request: Request
  params: { org: string; team_slug: string }
}) {
  return contractJsonEndpoint(
    request,
    deleteTeamContract,
    (data) =>
      httpResult(
        withPrincipal(request, data, async (actor, input) => {
          const org = await resolveUsernameForActor(actor, {
            subject: actor.subject,
            username: input.org,
          })
          if (org.status !== 'current' || org.target.kind !== 'Organization') return missing
          const team = await slugsForActor(actor, {
            subject: actor.subject,
            collection: 'Team',
            action: 'resolve',
            username: input.org,
            slug: input.team_slug,
          })
          if (
            team.status !== 'ok' ||
            team.ownerId !== org.target.id ||
            team.slug !== input.team_slug ||
            team.username !== input.org
          )
            return missing
          return manageTeamsForActor(actor, {
            accountId: org.target.id,
            action: 'delete',
            teamId: org.target.id + '/' + team.id,
            expectedVersion: input.expectedVersion,
          })
        }),
      ),
    { 'last-owner': 409 },
    (body) => ({ ...params, expectedVersion: removalPrecondition(request, body) }),
  )
}
