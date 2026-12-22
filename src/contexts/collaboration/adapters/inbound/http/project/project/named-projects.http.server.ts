import { updateOrganizationItemContract } from '../../../../../contracts/project-item-update-organization-item.contract.ts'
import { readOrganizationItemContract } from '../../../../../contracts/project-item-read-organization-item.contract.ts'
import { listOrganizationItemsContract } from '../../../../../contracts/project-item-list-organization-items.contract.ts'
import { updateUserItemContract } from '../../../../../contracts/project-item-update-user-item.contract.ts'
import { readUserItemContract } from '../../../../../contracts/project-item-read-user-item.contract.ts'
import { listUserItemsContract } from '../../../../../contracts/project-item-list-user-items.contract.ts'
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
import { publicUserIdentity } from '../../../../../contracts/project-address.schema.ts'
import {
  publicUsernamesForActor,
  resolveUsernameForActor,
} from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import {
  listMyProjectsForActor,
  manageFieldsForActor,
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
  projectNumber?: number,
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
    ...(projectNumber === undefined ? { summaryOnly: true as const } : { projectNumber }),
    expectedSubject: input.expectedSubject,
    ...(kind === 'Organization' ? { organizationId: owner.target.id } : {}),
  })
  return listed.status === 'ok' ? { ...listed, ownerId: owner.target.id } : listed
}
async function directory(
  request: Request,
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
  const page = before === undefined ? rows.slice(0, per_page) : rows.slice(-per_page)
  const names = await publicUsernamesForActor(
    actor,
    page.flatMap((p) => (p.createdBy ? [p.createdBy] : [])),
  )
  const identity = publicUserIdentity(request, input.login, result.ownerId)
  const owner = { ...identity, type: kind, node_id: kind + ':' + result.ownerId }
  if (kind === 'Organization') {
    const url = new URL('/api/orgs/' + encodeURIComponent(input.login), request.url).href
    owner.url = url
    owner.repos_url = url + '/repos'
    owner.events_url = url + '/events'
  }
  const entries = []
  for (const project of page) {
    if (project.createdAt === undefined || project.updatedAt === undefined)
      throw Error('Missing project snapshot times')
    const login = project.createdBy && names.get(project.createdBy)
    if (!project.createdBy || !login) return { status: 'conflict' } as const
    const closed = project.lifecycle?.closed ?? false
    entries.push({
      id: project.id,
      node_id: 'Project:' + project.id,
      owner,
      creator: publicUserIdentity(request, login, project.createdBy),
      description: null,
      short_description: null,
      deleted_at: null,
      deleted_by: null,
      closed_at:
        closed && project.lifecycle?.closedAt !== undefined
          ? new Date(project.lifecycle.closedAt).toISOString()
          : null,
      created_at: new Date(project.createdAt).toISOString(),
      updated_at: new Date(project.updatedAt).toISOString(),
      number: project.number,
      title: project.title,
      public: project.visibility?.visible ?? false,
      closed,
    })
  }
  return entries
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
    ? itemResult(actor, kind, { ...input, item_id: result.itemId }, target.projectId)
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
      withPrincipal(request, input, (actor) => directory(request, actor, 'User', input)).then(
        (result) => v.parse(listUserProjectsContract.output, describe(result)),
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
      withPrincipal(request, input, (actor) =>
        directory(request, actor, 'Organization', input),
      ).then((result) => v.parse(listOrganizationProjectsContract.output, describe(result))),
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

type ItemAddress = {
  login: string
  expectedSubject?: string
  project_number: number
  item_id?: string
}
async function visibleItems(
  actor: Principal,
  kind: OwnerKind,
  input: ItemAddress,
  expectedId?: string,
) {
  const result = await ownerProjects(actor, kind, input, input.project_number)
  if (result.status !== 'ok') return result
  const matches = result.projects.filter((p) => p.number === input.project_number)
  if (matches.length !== 1 || (expectedId !== undefined && matches[0].id !== expectedId))
    return missing
  const project = matches[0]
  return {
    status: 'ok' as const,
    ownerId: result.ownerId,
    projectId: project.id,
    active: project.items,
    archived: project.archivedItems ?? [],
  }
}
type Item = Extract<Awaited<ReturnType<typeof visibleItems>>, { status: 'ok' }>['active'][number]
function projectItem(row: Item, fields?: Array<string>) {
  if (row.createdAt === undefined || row.updatedAt === undefined)
    throw Error('Missing item snapshot times')
  return {
    id: row.id,
    content_type: row.kind === 'issue' ? 'Issue' : 'DraftIssue',
    created_at: new Date(row.createdAt).toISOString(),
    updated_at: new Date(row.updatedAt).toISOString(),
    archived_at: row.archivedAt === undefined ? null : new Date(row.archivedAt).toISOString(),
    fields: fields
      ? (row.fieldValues ?? [])
          .filter((x) => fields.includes(x.fieldId))
          .map((x) => ({ id: x.fieldId, value: x.value }))
      : [{ id: 'title', value: row.title }],
  }
}
async function itemResult(
  actor: Principal,
  kind: OwnerKind,
  input: ItemAddress & { fields?: Array<string> },
  expectedId?: string,
) {
  const result = await visibleItems(actor, kind, input, expectedId)
  if (result.status !== 'ok') return result
  const row = [...result.active, ...result.archived].find((x) => x.id === input.item_id)
  return row ? { status: 'ok', ...projectItem(row, input.fields) } : missing
}
async function itemDirectory(
  actor: Principal,
  kind: OwnerKind,
  input: v.InferOutput<typeof listUserItemsContract.input>,
) {
  const result = await visibleItems(actor, kind, input)
  if (result.status !== 'ok') return result
  const { q, before, after, fields, per_page } = input
  const rows =
    q === 'is:archived'
      ? result.archived
      : result.active.filter((row) => {
          if (!q) return true
          if (q === 'is:issue') return row.kind === 'issue'
          if (q === 'is:draft') return row.kind === 'draft'
          if (q === 'is:open' || q === 'is:closed')
            return row.kind === 'issue' && (row.closeReason === null) === (q === 'is:open')
          return row.title.toLowerCase().includes(q.toLowerCase())
        })
  const cursor = before ?? after
  const index = rows.findIndex((row) => row.id === cursor)
  if (cursor !== undefined && index < 0) return missing
  return (
    before
      ? rows.slice(Math.max(0, index - per_page), index)
      : rows.slice(index + 1, index + 1 + per_page)
  ).map((row) => projectItem(row, fields))
}
async function patchItem(
  actor: Principal,
  kind: OwnerKind,
  input: v.InferOutput<typeof updateUserItemContract.input>,
) {
  const result = await visibleItems(actor, kind, input)
  if (result.status !== 'ok') return result
  const item = result.active.find((row) => row.id === input.item_id)
  if (!item) return missing
  const changes = input.fields.map(({ id, value }) => ({
    fieldId: id,
    value,
    expectedVersion: item.fieldValues?.find((x) => x.fieldId === id)?.version ?? 0,
  }))
  const saved = await manageFieldsForActor(actor, {
    subject: actor.subject,
    action: 'patchValues',
    ownerId: result.ownerId,
    projectId: result.projectId,
    projectNumber: input.project_number,
    itemId: item.id,
    changes,
  })
  if (saved.status !== 'ok') return saved
  return itemResult(
    actor,
    kind,
    { ...input, fields: changes.map((x) => x.fieldId) },
    result.projectId,
  )
}
function itemQuery(request: Request) {
  const search = new URL(request.url).searchParams
  const fields = search.getAll('fields[]')
  search.delete('fields[]')
  if (search.size !== new Set(search.keys()).size || (fields.length && search.has('fields')))
    throw Error('Ambiguous query')
  return { ...Object.fromEntries(search), ...(fields.length ? { fields: fields.join(',') } : {}) }
}
export function listUserItems({
  request,
  params,
}: {
  request: Request
  params: { username: string; project_number: string }
}) {
  return contractJsonEndpoint(
    request,
    listUserItemsContract,
    (input) =>
      withPrincipal(request, input, (actor) => itemDirectory(actor, 'User', input)).then((result) =>
        v.parse(listUserItemsContract.output, describe(result)),
      ),
    {},
    () => bodyFields(itemQuery(request), params.username, params.project_number),
  )
}
export function readUserItem({
  request,
  params,
}: {
  request: Request
  params: { username: string; project_number: string; item_id: string }
}) {
  return contractJsonEndpoint(
    request,
    readUserItemContract,
    (input) =>
      withPrincipal(request, input, (actor) => itemResult(actor, 'User', input)).then((result) =>
        v.parse(readUserItemContract.output, describe(result)),
      ),
    {},
    () => bodyFields(itemQuery(request), params.username, params.project_number, params.item_id),
  )
}
export function updateUserItem({
  request,
  params,
}: {
  request: Request
  params: { username: string; project_number: string; item_id: string }
}) {
  return contractJsonEndpoint(
    request,
    updateUserItemContract,
    (input) =>
      withPrincipal(request, input, (actor) => patchItem(actor, 'User', input)).then((result) =>
        v.parse(updateUserItemContract.output, describe(result)),
      ),
    {},
    (body) => bodyFields(body, params.username, params.project_number, params.item_id),
  )
}
export function listOrganizationItems({
  request,
  params,
}: {
  request: Request
  params: { org: string; project_number: string }
}) {
  return contractJsonEndpoint(
    request,
    listOrganizationItemsContract,
    (input) =>
      withPrincipal(request, input, (actor) => itemDirectory(actor, 'Organization', input)).then(
        (result) => v.parse(listOrganizationItemsContract.output, describe(result)),
      ),
    {},
    () => bodyFields(itemQuery(request), params.org, params.project_number),
  )
}
export function readOrganizationItem({
  request,
  params,
}: {
  request: Request
  params: { org: string; project_number: string; item_id: string }
}) {
  return contractJsonEndpoint(
    request,
    readOrganizationItemContract,
    (input) =>
      withPrincipal(request, input, (actor) => itemResult(actor, 'Organization', input)).then(
        (result) => v.parse(readOrganizationItemContract.output, describe(result)),
      ),
    {},
    () => bodyFields(itemQuery(request), params.org, params.project_number, params.item_id),
  )
}
export function updateOrganizationItem({
  request,
  params,
}: {
  request: Request
  params: { org: string; project_number: string; item_id: string }
}) {
  return contractJsonEndpoint(
    request,
    updateOrganizationItemContract,
    (input) =>
      withPrincipal(request, input, (actor) => patchItem(actor, 'Organization', input)).then(
        (result) => v.parse(updateOrganizationItemContract.output, describe(result)),
      ),
    {},
    (body) => bodyFields(body, params.org, params.project_number, params.item_id),
  )
}
