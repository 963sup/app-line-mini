import { listUserProjectsContract } from '../../../../../contracts/project-list-user-projects.contract.ts'
import { addUserItemContract } from '../../../../../contracts/project-item-add-user-item.contract.ts'
import { deleteUserItemContract } from '../../../../../contracts/project-item-delete-user-item.contract.ts'
import { listOrganizationProjectsContract } from '../../../../../contracts/project-list-organization-projects.contract.ts'
import { addOrganizationItemContract } from '../../../../../contracts/project-item-add-organization-item.contract.ts'
import { deleteOrganizationItemContract } from '../../../../../contracts/project-item-delete-organization-item.contract.ts'
import * as v from 'valibot'
import type { Principal } from '../../../../../../../core/identity/identity-principal.core.ts'
import { isInputRecord } from '../../../../../../../core/operation/operation-record.core.ts'
import { contractJsonEndpoint } from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { resolveUsernameForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import {
  listMyProjectsForActor,
  manageIssueItemsForActor,
} from '../../../../../../../bootstrap/operations/project/project-public.server.ts'
import { listIssuesForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { resolveRepositoryRoute } from '../../repository/repository/resolve-repository.http.server.ts'

type OwnerKind = 'User' | 'Organization'
const missing = { status: 'not-found' } as const
function describe(result: unknown) {
  if (isInputRecord(result) && result.status !== 'ok')
    return {
      ...result,
      message: result.status === 'not-found' ? 'Not Found' : 'Project request rejected',
    }
  return result
}
function queryFields(request: Request, login: string) {
  const search = new URL(request.url).searchParams
  if (search.has('login') || search.size !== new Set(search.keys()).size)
    throw Error('Ambiguous query')
  return { ...Object.fromEntries(search), login }
}
function bodyFields(body: unknown, login: string, project_number: string, item_id?: string) {
  if (
    !isInputRecord(body) ||
    ['login', 'project_number', 'item_id'].some((key) => Object.hasOwn(body, key))
  )
    throw Error('Address must come from route')
  return { ...body, login, project_number, ...(item_id !== undefined ? { item_id } : {}) }
}
async function ownerProjects(
  actor: Principal,
  kind: OwnerKind,
  input: { login: string; expectedSubject?: string },
) {
  const owner = await resolveUsernameForActor(actor, {
    subject: actor.subject,
    username: input.login,
  })
  if (
    owner.status !== 'current' ||
    owner.target.kind !== kind ||
    (kind === 'User' && owner.target.id !== actor.subject)
  )
    return missing
  const listed = await listMyProjectsForActor(actor, {
    summaryOnly: true,
    expectedSubject: input.expectedSubject,
    ...(kind === 'Organization' ? { organizationId: owner.target.id } : {}),
  })
  return listed.status === 'ok' ? { ...listed, ownerId: owner.target.id } : listed
}
async function directory(
  actor: Principal,
  kind: OwnerKind,
  input: v.InferOutput<typeof listUserProjectsContract.input>,
) {
  const result = await ownerProjects(actor, kind, input)
  if (result.status !== 'ok') return result
  const { before, after, per_page, q } = input
  const rows = result.projects.filter(
    (project) =>
      (before === undefined || project.number < before) &&
      (after === undefined || project.number > after) &&
      (q === undefined || Boolean(project.lifecycle?.closed) === (q === 'is:closed')),
  )
  return (before === undefined ? rows.slice(0, per_page) : rows.slice(-per_page)).map(
    (project) => ({
      id: project.id,
      number: project.number,
      title: project.title,
      public: project.visibility?.visible ?? false,
      closed: project.lifecycle?.closed ?? false,
    }),
  )
}
async function binding(
  actor: Principal,
  kind: OwnerKind,
  input: { login: string; expectedSubject?: string; project_number: number },
) {
  const result = await ownerProjects(actor, kind, input)
  if (result.status !== 'ok') return result
  const matches = result.projects.filter((project) => project.number === input.project_number)
  if (matches.length !== 1) return missing
  return {
    status: 'ok' as const,
    projectId: matches[0].id,
    address: { ownerId: result.ownerId, number: input.project_number },
  }
}
async function addItem(
  actor: Principal,
  kind: OwnerKind,
  input: v.InferOutput<typeof addUserItemContract.input>,
  request: Request,
) {
  const target = await binding(actor, kind, input)
  if (target.status !== 'ok') return target
  let issueId: string
  if ('id' in input) issueId = input.id
  else {
    const resource = await resolveRepositoryRoute(request, { owner: input.owner, repo: input.repo })
    if (resource instanceof Response) return missing
    const result = await listIssuesForActor(actor, { ...resource, detailNumber: input.number })
    if (result.status !== 'ok') return result
    const issue = result.issues.find((x) => x.number === input.number)
    if (!issue) return missing
    issueId = issue.id
  }
  const result = await manageIssueItemsForActor(actor, {
    action: 'add',
    projectId: target.projectId,
    address: target.address,
    issueId,
  })
  return result.status === 'ok' && 'itemId' in result
    ? { status: 'ok' as const, id: result.itemId }
    : result
}
async function removeItem(
  actor: Principal,
  kind: OwnerKind,
  input: v.InferOutput<typeof deleteUserItemContract.input>,
) {
  const target = await binding(actor, kind, input)
  if (target.status !== 'ok') return target
  return manageIssueItemsForActor(actor, {
    action: 'remove',
    projectId: target.projectId,
    address: target.address,
    itemId: input.item_id,
  })
}
export function listUserProjects({
  request,
  params,
}: {
  request: Request
  params: { username: string }
}) {
  return contractJsonEndpoint(
    request,
    listUserProjectsContract,
    (input) =>
      withPrincipal(request, input, (actor) => directory(actor, 'User', input)).then((result) =>
        v.parse(listUserProjectsContract.output, describe(result)),
      ),
    {},
    () => queryFields(request, params.username),
  )
}
export function addUserItem({
  request,
  params,
}: {
  request: Request
  params: { username: string; project_number: string }
}) {
  return contractJsonEndpoint(
    request,
    addUserItemContract,
    (input) =>
      withPrincipal(request, input, (actor) => addItem(actor, 'User', input, request)).then(
        (result) => v.parse(addUserItemContract.output, describe(result)),
      ),
    {},
    (body) => bodyFields(body, params.username, params.project_number),
  )
}
export function deleteUserItem({
  request,
  params,
}: {
  request: Request
  params: { username: string; project_number: string; item_id: string }
}) {
  return contractJsonEndpoint(
    request,
    deleteUserItemContract,
    (input) =>
      withPrincipal(request, input, (actor) => removeItem(actor, 'User', input)).then((result) =>
        v.parse(deleteUserItemContract.output, describe(result)),
      ),
    {},
    (body) => bodyFields(body, params.username, params.project_number, params.item_id),
  )
}
export function listOrganizationProjects({
  request,
  params,
}: {
  request: Request
  params: { org: string }
}) {
  return contractJsonEndpoint(
    request,
    listOrganizationProjectsContract,
    (input) =>
      withPrincipal(request, input, (actor) => directory(actor, 'Organization', input)).then(
        (result) => v.parse(listOrganizationProjectsContract.output, describe(result)),
      ),
    {},
    () => queryFields(request, params.org),
  )
}
export function addOrganizationItem({
  request,
  params,
}: {
  request: Request
  params: { org: string; project_number: string }
}) {
  return contractJsonEndpoint(
    request,
    addOrganizationItemContract,
    (input) =>
      withPrincipal(request, input, (actor) => addItem(actor, 'Organization', input, request)).then(
        (result) => v.parse(addOrganizationItemContract.output, describe(result)),
      ),
    {},
    (body) => bodyFields(body, params.org, params.project_number),
  )
}
export function deleteOrganizationItem({
  request,
  params,
}: {
  request: Request
  params: { org: string; project_number: string; item_id: string }
}) {
  return contractJsonEndpoint(
    request,
    deleteOrganizationItemContract,
    (input) =>
      withPrincipal(request, input, (actor) => removeItem(actor, 'Organization', input)).then(
        (result) => v.parse(deleteOrganizationItemContract.output, describe(result)),
      ),
    {},
    (body) => bodyFields(body, params.org, params.project_number, params.item_id),
  )
}
