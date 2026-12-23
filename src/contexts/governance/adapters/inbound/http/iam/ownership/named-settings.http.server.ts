import { manageAccessForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { parse } from 'valibot'
import { companyProfile } from '../../../../../contracts/organization-settings.schema.ts'
import type { InferOutput } from 'valibot'
import { organizationIdentity } from '../../../../../contracts/organization-membership-rest.schema.ts'
import { updateTeamContract } from '../../../../../contracts/organization-team-update-team.contract.ts'
import { readTeamContract } from '../../../../../contracts/organization-team-read-team.contract.ts'
import { updateOrganizationContract } from '../../../../../contracts/organization-ownership-update-organization.contract.ts'
import { readOrganizationContract } from '../../../../../contracts/organization-ownership-read-organization.contract.ts'
import { isInputRecord } from '../../../../../../../core/operation/operation-record.core.ts'
import type { Principal } from '../../../../../../../core/identity/identity-principal.core.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  listMyAccountsForActor,
  manageOwnersForActor,
  manageTeamsForActor,
  organizationPublication,
  resolveUsernameForActor,
  slugsForActor,
  teamRepositoryCount,
} from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { removalPrecondition } from '../../../../../../../infrastructure/http/request/http-removal-precondition.server.ts'

const missing = { status: 'not-found' } as const
type Org = { org: string }
type Team = Org & { team_slug: string }
type OrganizationUpdate = InferOutput<typeof updateOrganizationContract.input>
function organizationUpdate(request: Request, body: unknown) {
  if (!isInputRecord(body) || 'org' in body || 'expectedVersion' in body)
    throw Error('Unexpected organization identity')
  return { ...body, expectedVersion: removalPrecondition(request, {}) }
}
async function organization(actor: Principal, org: string) {
  const result = await resolveUsernameForActor(actor, { subject: actor.subject, username: org })
  if (result.status === 'current' && result.target.kind === 'Organization') return result.target.id
}
async function orgSettings(
  actor: Principal,
  request: Request,
  { org }: Org,
  change?: OrganizationUpdate,
) {
  const accountId = await organization(actor, org)
  if (!accountId) return missing
  if (change?.default_repository_permission !== undefined) {
    const changed = await manageAccessForActor(actor, {
      action: 'set-base',
      organizationId: accountId,
      expectedVersion: change.expectedVersion,
      permission: change.default_repository_permission,
    })
    if (changed.status !== 'ok')
      return changed.status === 'forbidden'
        ? ({ status: 'forbidden' } as const)
        : ({ status: 'conflict' } as const)
  } else if (change?.name !== undefined) {
    const updated = await manageOwnersForActor(actor, {
      accountId,
      action: 'rename',
      name: change.name,
      expectedVersion: change.expectedVersion,
    })
    if (updated.status !== 'ok') return updated
  } else if (change) {
    const updated = await manageOwnersForActor(actor, {
      action: 'company-profile',
      accountId,
      expectedVersion: change.expectedVersion,
      profile: parse(companyProfile, change),
    })
    if (updated.status !== 'ok') return updated
  }
  const current = await manageOwnersForActor(actor, { action: 'inspect', accountId })
  if (!('ownership' in current)) return { status: 'forbidden' } as const
  const publication = await organizationPublication(accountId)
  if (!publication) return missing
  return {
    status: 'ok',
    ...organizationIdentity(request, org, accountId),
    type: 'Organization',
    ...current.ownership.companyProfile,
    name: current.ownership.name ?? null,
    version: current.ownership.version,
    ...publication,
    html_url: new URL('/' + encodeURIComponent(org), request.url).href,
  } as const
}
async function teamChange(
  actor: Principal,
  org: string,
  accountId: string,
  change: InferOutput<typeof updateTeamContract.input>,
) {
  if ('permission' in change)
    return {
      action: 'repository-default',
      defaultRepositoryRole:
        change.permission === 'push' ? 'write' : change.permission === 'pull' ? 'read' : 'admin',
    } as const
  if ('privacy' in change)
    return { action: 'visibility', visible: change.privacy === 'closed' } as const
  if ('name' in change)
    return {
      action: 'rename',
      name: change.name,
      ...(change.description !== undefined && { description: change.description }),
      ...(change.notification_setting !== undefined && {
        notifications: change.notification_setting === 'notifications_enabled',
      }),
    } as const
  let parentTeamId = 'parent_team_id' in change ? change.parent_team_id : null
  if ('parent_team_slug' in change && change.parent_team_slug !== null) {
    const parent = await slugsForActor(actor, {
      subject: actor.subject,
      collection: 'Team',
      action: 'resolve',
      username: org,
      slug: change.parent_team_slug,
    })
    if (
      parent.status !== 'ok' ||
      parent.ownerId !== accountId ||
      parent.username !== org ||
      parent.slug !== change.parent_team_slug
    )
      return
    parentTeamId = accountId + '/' + parent.id
  }
  if (parentTeamId !== null && !parentTeamId.startsWith(accountId + '/')) return
  return { action: 'set-parent', parentTeamId } as const
}
async function teamSettings(
  actor: Principal,
  request: Request,
  { org, team_slug }: Team,
  change?: InferOutput<typeof updateTeamContract.input>,
) {
  const accountId = await organization(actor, org)
  if (!accountId) return missing
  const team = await slugsForActor(actor, {
    subject: actor.subject,
    collection: 'Team',
    action: 'resolve',
    username: org,
    slug: team_slug,
  })
  if (
    team.status !== 'ok' ||
    team.ownerId !== accountId ||
    team.slug !== team_slug ||
    team.username !== org
  )
    return missing
  const teamId = accountId + '/' + team.id
  if (change) {
    const scope = { accountId, teamId, expectedVersion: change.expectedVersion }
    const command = await teamChange(actor, org, accountId, change)
    if (!command) return missing
    const updated = await manageTeamsForActor(actor, { ...scope, ...command })
    if (updated.status !== 'ok') return updated
  }
  const current = await listMyAccountsForActor(actor, { accountId, teamId })
  if (current.status !== 'ok') return current
  const row = current.teams.find((t) => t.id === teamId && t.ownerAccountId === accountId)
  if (
    !row ||
    row.membersCount === undefined ||
    row.createdAt === undefined ||
    row.updatedAt === undefined ||
    !row.incarnation
  )
    return missing
  const repos_count = await teamRepositoryCount(actor, accountId, teamId, row.incarnation)
  if (repos_count === undefined) return missing
  const publication = await organizationPublication(accountId)
  if (!publication) return missing
  const path = '/orgs/' + encodeURIComponent(org) + '/teams/' + encodeURIComponent(team_slug)
  const url = new URL('/api' + path, request.url).href
  return {
    status: 'ok',
    organization: {
      ...organizationIdentity(request, org, accountId),
      html_url: new URL('/' + encodeURIComponent(org), request.url).href,
      type: 'Organization',
      ...publication,
    },
    repos_count,
    created_at: new Date(row.createdAt).toISOString(),
    updated_at: new Date(row.updatedAt).toISOString(),
    members_count: row.membersCount,
    id: teamId,
    node_id: 'Team:' + teamId,
    slug: team_slug,
    type: 'organization',
    permission:
      row.defaultRepositoryRole === 'write'
        ? 'push'
        : row.defaultRepositoryRole === 'admin'
          ? 'admin'
          : 'pull',
    privacy: row.visible === true ? 'closed' : 'secret',
    repositories_url: url + '/repos',
    notification_setting:
      row.notifications === false ? 'notifications_disabled' : 'notifications_enabled',
    name: row.name,
    description: row.description ?? null,
    url,
    html_url: new URL(path, request.url).href,
    repos_url: url + '/repos',
    members_url: url + '/members{/member}',
  } as const
}
/** @publicHttpRoute /api/orgs/$org */
export function readOrganization({ request, params }: { request: Request; params: Org }) {
  return contractJsonEndpoint(
    request,
    readOrganizationContract,
    (data) =>
      httpResult(
        withPrincipal(request, data, (actor, input) => orgSettings(actor, request, input)),
      ),
    { 'last-owner': 409 },
    () => params,
  )
}
/** @publicHttpRoute /api/orgs/$org */
export function updateOrganization({ request, params }: { request: Request; params: Org }) {
  return contractJsonEndpoint(
    request,
    updateOrganizationContract,
    (data) =>
      httpResult(
        withPrincipal(request, data, (actor, input) => orgSettings(actor, request, input, input)),
      ),
    { 'last-owner': 409 },
    (body) => ({ ...params, ...organizationUpdate(request, body) }),
  )
}
/** @publicHttpRoute /api/orgs/$org/teams/$team_slug */
export function readTeam({ request, params }: { request: Request; params: Team }) {
  return contractJsonEndpoint(
    request,
    readTeamContract,
    (data) =>
      httpResult(
        withPrincipal(request, data, (actor, input) => teamSettings(actor, request, input)),
      ),
    { 'last-owner': 409 },
    () => params,
  )
}
/** @publicHttpRoute /api/orgs/$org/teams/$team_slug */
export function updateTeam({ request, params }: { request: Request; params: Team }) {
  return contractJsonEndpoint(
    request,
    updateTeamContract,
    (data) =>
      httpResult(
        withPrincipal(request, data, (actor, input) => teamSettings(actor, request, input, input)),
      ),
    { 'last-owner': 409 },
    (body) => {
      if (
        !isInputRecord(body) ||
        Object.keys(body).some((k) => ['org', 'team_slug', 'expectedVersion'].includes(k))
      )
        throw Error('Unknown team setting')
      return { ...params, ...body, expectedVersion: removalPrecondition(request, {}) }
    },
  )
}
