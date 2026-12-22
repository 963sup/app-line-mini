import { publicUserIdentity } from '../../../../../contracts/organization-membership-rest.schema.ts'
import { readMemberContract } from '../../../../../contracts/organization-membership-read-member.contract.ts'
import { readTeamMemberContract } from '../../../../../contracts/organization-membership-read-team-member.contract.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  manageOwnersForActor,
  resolveUsernameForActor,
  slugsForActor,
} from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import {
  changeOwnerEligibilityForActor,
  changeTeamMembershipForActor,
  readMembersForActor,
} from '../../../../../../../bootstrap/operations/iam/iam-public.server.ts'
import { addMemberContract } from '../../../../../contracts/organization-membership-add-member.contract.ts'
import { removeMemberContract } from '../../../../../contracts/organization-membership-remove-member.contract.ts'
import { grantMemberContract } from '../../../../../contracts/organization-membership-grant-member.contract.ts'
import { revokeMemberContract } from '../../../../../contracts/organization-membership-revoke-member.contract.ts'
import { isInputRecord } from '../../../../../../../core/operation/operation-record.core.ts'
import type { Principal } from '../../../../../../../core/identity/identity-principal.core.ts'

type Address = { org: string; username: string }
type Route = { request: Request; params: Address }
type TeamRoute = { request: Request; params: Address & { team_slug: string } }
function prepare({ request, params }: Route) {
  return (body: unknown) => {
    if (!isInputRecord(body) || Object.keys(body).some((key) => key !== 'role'))
      throw Error('Only role belongs in the request body')
    const version = /^"([1-9]\d*)"$/.exec(request.headers.get('if-match') ?? '')
    return { ...params, ...body, expectedVersion: Number(version?.[1]) }
  }
}
const missing = { status: 'not-found' } as const
async function resolve(actor: Principal, { org, username }: Address) {
  const subject = actor.subject
  const [organization, user] = await Promise.all([
    resolveUsernameForActor(actor, { subject, username: org }),
    resolveUsernameForActor(actor, { subject, username }),
  ])
  if (
    organization.status !== 'current' ||
    organization.target.kind !== 'Organization' ||
    user.status !== 'current' ||
    user.target.kind !== 'User'
  )
    return
  return { accountId: organization.target.id, userId: user.target.id }
}
const errors = { 'last-owner': 409 }
export function addMember(route: Route) {
  const { request } = route
  return contractJsonEndpoint(
    request,
    addMemberContract,
    (data) =>
      httpResult(
        withPrincipal(request, data, async (actor, input) => {
          const target = await resolve(actor, input)
          if (!target) return missing
          const snapshot = await manageOwnersForActor(actor, {
            accountId: target.accountId,
            action: 'inspect',
          })
          if (!('ownership' in snapshot)) return { status: 'forbidden' } as const
          if (
            snapshot.ownership.version !== input.expectedVersion ||
            snapshot.ownership.directOwners.includes(target.userId)
          )
            return { status: 'conflict' } as const
          const result = await changeOwnerEligibilityForActor(actor, {
            ...target,
            expectedVersion: input.expectedVersion,
            action: 'add-member',
          })
          if (result.status !== 'ok') return result
          return {
            ...result,
            state: 'active',
            role: 'member',
            ...organizationLinks(request, input, target),
          } as const
        }),
      ),
    errors,
    prepare(route),
  )
}
export function removeMember(route: Route) {
  const { request } = route
  return contractJsonEndpoint(
    request,
    removeMemberContract,
    (data) =>
      httpResult(
        withPrincipal(request, data, async (actor, input) => {
          const target = await resolve(actor, input)
          return target
            ? changeOwnerEligibilityForActor(actor, {
                ...target,
                expectedVersion: input.expectedVersion,
                action: 'remove-member',
              })
            : missing
        }),
      ),
    errors,
    prepare(route),
  )
}
async function resolveTeam(actor: Principal, input: TeamRoute['params']) {
  const target = await resolve(actor, input)
  if (!target) return
  const team = await slugsForActor(actor, {
    subject: actor.subject,
    action: 'resolve',
    collection: 'Team',
    username: input.org,
    slug: input.team_slug,
  })
  if (team.status !== 'ok' || team.ownerId !== target.accountId || team.slug !== input.team_slug)
    return
  return { ...target, teamId: target.accountId + '/' + team.id }
}
export function grantMember(route: TeamRoute) {
  const { request } = route
  return contractJsonEndpoint(
    request,
    grantMemberContract,
    (data) =>
      httpResult(
        withPrincipal(request, data, async (actor, input) => {
          const target = await resolveTeam(actor, input)
          if (!target) return missing
          const current = await readMembersForActor(actor, {
            accountId: target.accountId,
            teamId: target.teamId,
          })
          if (current.status !== 'ok') return current
          if (current.version !== input.expectedVersion) return { status: 'conflict' } as const
          const existing = current.members.includes(target.userId)
          const role =
            input.role ?? (current.maintainers?.includes(target.userId) ? 'maintainer' : 'member')
          const result = await changeTeamMembershipForActor(actor, {
            ...target,
            action: 'grant',
            expectedVersion: input.expectedVersion,
            ...(input.role && (existing || role === 'maintainer') ? { role } : {}),
          })
          if (result.status !== 'ok') return result
          return {
            ...result,
            state: 'active',
            role,
            url: membershipUrl(request),
          } as const
        }),
      ),
    {},
    prepare(route),
  )
}
export function revokeMember(route: TeamRoute) {
  const { request } = route
  return contractJsonEndpoint(
    request,
    revokeMemberContract,
    (data) =>
      httpResult(
        withPrincipal(request, data, async (actor, input) => {
          const target = await resolveTeam(actor, input)
          return target
            ? changeTeamMembershipForActor(actor, {
                ...target,
                expectedVersion: input.expectedVersion,
                action: 'revoke',
              })
            : missing
        }),
      ),
    {},
    prepare(route),
  )
}

function membershipUrl(request: Request) {
  const { origin, pathname } = new URL(request.url)
  return origin + pathname
}
function organizationLinks(
  request: Request,
  { org, username }: Address,
  target: { accountId: string; userId: string },
) {
  const avatar_url = new URL('/account-avatar.svg', request.url).href
  const organization_url = new URL('/api/orgs/' + encodeURIComponent(org), request.url).href
  return {
    url: membershipUrl(request),
    organization_url,
    organization: {
      login: org,
      avatar_url,
      description: null,
      events_url: organization_url + '/events',
      hooks_url: organization_url + '/hooks',
      issues_url: organization_url + '/issues',
      members_url: organization_url + '/members{/member}',
      public_members_url: organization_url + '/public_members{/member}',
      url: organization_url,
      id: target.accountId,
      node_id: 'Organization:' + target.accountId,
      repos_url: organization_url + '/repos',
    },
    user: publicUserIdentity(request, username, target.userId),
  }
}
function pathOnly(route: Route) {
  return (query: unknown) => {
    if (!isInputRecord(query) || Object.keys(query).length)
      throw Error('Unexpected membership query')
    return route.params
  }
}
export function readMember(route: Route) {
  const { request } = route
  return contractJsonEndpoint(
    request,
    readMemberContract,
    (data) =>
      httpResult(
        withPrincipal(request, data, async (actor, input) => {
          const target = await resolve(actor, input)
          if (!target) return missing
          const snapshot = await manageOwnersForActor(actor, {
            accountId: target.accountId,
            action: 'inspect',
          })
          if (!('ownership' in snapshot)) return { status: 'forbidden' } as const
          const { members, directOwners, version } = snapshot.ownership
          if (!members.includes(target.userId)) return missing
          return {
            status: 'ok',
            state: 'active',
            role: directOwners.includes(target.userId) ? 'admin' : 'member',
            version,
            ...organizationLinks(request, input, target),
          } as const
        }),
      ),
    {},
    pathOnly(route),
  )
}
export function readTeamMember(route: TeamRoute) {
  const { request } = route
  return contractJsonEndpoint(
    request,
    readTeamMemberContract,
    (data) =>
      httpResult(
        withPrincipal(request, data, async (actor, input) => {
          const target = await resolveTeam(actor, input)
          if (!target) return missing
          const current = await readMembersForActor(actor, {
            accountId: target.accountId,
            teamId: target.teamId,
          })
          if (current.status !== 'ok') return current
          if (!current.members.includes(target.userId)) return missing
          return {
            status: 'ok',
            state: 'active',
            role: current.maintainers?.includes(target.userId) ? 'maintainer' : 'member',
            version: current.version,
            url: membershipUrl(request),
          } as const
        }),
      ),
    {},
    pathOnly(route),
  )
}
