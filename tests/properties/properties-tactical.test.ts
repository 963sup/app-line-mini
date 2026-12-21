import { expect, test, vi } from 'vitest'
import { rankEvidence } from '../../src/contexts/communication/domain/channel-conversation-ranking.service.ts'
import { operateKnowledgeEntry } from '../../src/contexts/operations/application/resource-manage-knowledge-entry.command.ts'
import type { KnowledgeEntryDependencies } from '../../src/contexts/operations/ports/outbound/resource-knowledge-entry-store.out-port.ts'
import { transactionScopeBrand } from '../../src/core/transaction/transaction-scope.core.ts'
import {
  combineHistory,
  historyOf,
} from '../../src/contexts/collaboration/domain/repository-version-control-history.service.ts'
import { withinVersionLimits } from '../../src/contexts/collaboration/domain/repository-version-control-limits.specification.ts'
import { initialVersionState } from '../../src/contexts/collaboration/domain/repository-version-state.aggregate.ts'
import { manageAnnouncement } from '../../src/contexts/collaboration/application/repository-manage-announcement.command.ts'
import { manageRestrictedAnnouncement } from '../../src/contexts/collaboration/application/repository-manage-restricted-announcement.command.ts'
import { setVisibilityContract as projectSetVisibilityContract } from '../../src/contexts/collaboration/contracts/project-set-visibility.contract.ts'
import { setVisibilityContract as repositorySetVisibilityContract } from '../../src/contexts/collaboration/contracts/repository-set-visibility.contract.ts'
import { safeParse } from 'valibot'
import { inspectLayer } from '../../scripts/check/check-domain.tool.ts'
import { manageTeams } from '../../src/contexts/governance/application/organization-manage-teams.command.ts'
import type { GovernedAccount } from '../../src/contexts/governance/domain/organization-account-governed-account.entity.ts'
import { advanceSession } from '../../src/contexts/communication/domain/channel-conversation-personal.service.ts'
import { decideKnowledge } from '../../src/contexts/operations/domain/resource-information-knowledge-entry.aggregate.ts'
import {
  cancelAppointment,
  finishAppointment,
  scheduleAppointment,
} from '../../src/contexts/collaboration/domain/repository-actions-appointment.aggregate.ts'
import { summarizeReactions } from '../../src/contexts/collaboration/domain/repository-comment-reactions.vo.ts'
import { commitAuthorized } from '../../src/core/operation/operation-authorized-write.core.ts'
import { commitOwnerVisibility } from '../../src/contexts/governance/application/organization-ownership.service.ts'

test('reject generic, effectful and empty domain decisions and concrete stores', () => {
  const path = 'src/contexts/governance/domain/organization-team.'
  for (const [role, source] of [
    ['model', 'export type Team = {}'],
    ['entity', 'export type Team = { id:string }'],
    ['event', 'export type Created = Stamp & { id:string }'],
    ['vo', 'export type Name = { value:string }'],
    ['policy', 'export type Owner = string'],
    ['repository', 'export function save(){}'],
    ['service', 'export async function load(){}'],
    ['policy', 'export function allowed(){return Date.now()}'],
    ['aggregate', "import db from 'firebase-admin'; export function run(){return db}"],
    ['factory', 'export function create(){return crypto.randomUUID()}'],
  ])
    expect(inspectLayer(path + role + '.ts', source).errors.length).toBeGreaterThan(0)
  expect(
    inspectLayer(path + 'policy.ts', 'export function allowed(owner:boolean){return owner}').errors,
  ).toEqual([])
})

const org: GovernedAccount = {
  kind: 'Organization',
  id: 'organization:a',
  enterpriseId: 'enterprise:b',
  members: ['o', 'm'],
  directOwners: ['o'],
  version: 7,
}
const enterprise: GovernedAccount = {
  kind: 'Enterprise',
  id: 'enterprise:b',
  version: 11,
  members: ['o'],
  directOwners: ['o'],
  teams: [
    {
      id: 'enterprise:b/t',
      name: 'T',
      ownerAccountId: 'enterprise:b',
      visible: true,
      incarnation: 'v',
      members: ['o'],
    },
  ],
}
test('link checks enterprise authority before stale version and guards both snapshots', async () => {
  const save = vi.fn(() => Promise.resolve(true))
  const services = {
    read: (id: string) => Promise.resolve(id === org.id ? org : enterprise),
    save,
    removeTeam: vi.fn(),
  }
  const link = {
    action: 'link',
    accountId: org.id,
    teamId: 'enterprise:b/t',
    expectedVersion: 6,
  } as const
  expect(await manageTeams('m', link, services)).toEqual({ status: 'forbidden' })
  expect(await manageTeams('o', link, services)).toEqual({ status: 'conflict' })
  expect(save).not.toHaveBeenCalled()
  expect(await manageTeams('o', { ...link, expectedVersion: 7 }, services)).toEqual({
    status: 'ok',
    version: 8,
  })
  expect(save).toHaveBeenCalledExactlyOnceWith(
    org.id,
    7,
    { linkedTeams: [link.teamId] },
    { id: enterprise.id, version: 11 },
  )
})
test('new team incarnation follows successful creation and denied edits never write', async () => {
  const save = vi.fn(() => Promise.resolve(true))
  const services = { read: () => Promise.resolve(org), save, removeTeam: vi.fn() }
  const create = {
    action: 'create',
    accountId: org.id,
    expectedVersion: 7,
    name: 'T',
    teamId: org.id + '/t',
  } as const
  expect(await manageTeams('z', create, services)).toEqual({ status: 'forbidden' })
  expect(await manageTeams('m', create, services)).toEqual({ status: 'ok', version: 8 })
  expect(save).toHaveBeenCalledExactlyOnceWith(
    org.id,
    7,
    { teams: [expect.objectContaining({ members: ['m'], incarnation: expect.any(String) })] },
    undefined,
  )
})
test('knowledge withdrawal hides the record and stale or archived writes fail', () => {
  const target = { ownerId: 'o', repositoryId: 'r', id: 'k' }
  const row = {
    id: 'k',
    title: 'T',
    claim: 'C',
    version: 3,
    state: 'published',
    evidence: { fileId: 'f', revisionId: 'r' },
  } as const
  const cmd = { ...target, action: 'withdraw', version: 3 } as const
  expect(decideKnowledge(row, cmd, 'a', true, true)).toEqual({ status: 'forbidden' })
  expect(decideKnowledge(row, { ...cmd, version: 2 }, 'a', false, true)).toEqual({
    status: 'conflict',
  })
  const write = { ...row, version: 4, state: 'withdrawn' } as const
  expect(decideKnowledge(row, cmd, 'a', false, true)).toEqual({ status: 'ok', write })
  expect(decideKnowledge(write, { ...target, action: 'read' }, 'a', false, true)).toEqual({
    status: 'not-found',
  })
})
test('appointment replay ignores the new clock and terminal states cannot transition', () => {
  const row = {
    id: 'a',
    ownerId: 'o',
    repositoryId: 'r',
    subject: 's',
    ownerGeneration: 3,
    title: 'T',
    operation: 'project.task.create',
    createdAt: 10,
    scheduledAt: 20,
    status: 'pending',
  } as const
  const done = finishAppointment(row, 21, 'ok')
  expect(scheduleAppointment(done, { ...row, createdAt: 30 })).toEqual({ status: 'ok', row: done })
  expect(cancelAppointment(done, row, 31)).toEqual({ status: 'conflict' })
  expect(cancelAppointment(row, { ...row, ownerGeneration: 4 }, 31)).toEqual({
    status: 'not-found',
  })
  expect(finishAppointment(done, 50, 'invalid')).toBe(done)
})
test('personal events reject wrong owners, replays and expired input', () => {
  const first = advanceSession(undefined, 'u', 100, 'a', 101)
  expect(first?.ids).toEqual(['a'])
  expect(advanceSession(first, 'u', 100, 'a', 102)).toBeUndefined()
  expect(advanceSession(first, 'v', 100, 'b', 102)).toBeUndefined()
  expect(advanceSession(first, 'u', 100, 'b', 300100)).toBeUndefined()
  expect(advanceSession(first, 'u', 100, 'b', 101)?.ids).toEqual(['a', 'b'])
  expect(first?.ids).toEqual(['a'])
})
test('reaction summaries expose counts and viewer membership in vocabulary order', () => {
  expect(
    summarizeReactions(
      [
        { kind: 'eyes', actorId: 'v' },
        { kind: 'heart', actorId: 'u' },
        { kind: 'heart', actorId: 'v' },
      ],
      'u',
    ),
  ).toEqual([
    { kind: 'heart', count: 2, viewerHasReacted: true },
    { kind: 'eyes', count: 1, viewerHasReacted: false },
  ])
})
test('write denials have no effects and version conflicts stay distinct', async () => {
  const write = vi.fn(() => Promise.resolve(false))
  const input = { id: 'r', subject: 's', ownerId: 'o', visible: true, version: 1 }
  expect(await commitAuthorized(input, false, write)).toEqual({ status: 'forbidden' })
  write.mockClear()
  const resolve = vi.fn((_subject: string, _organizationId?: string) =>
    Promise.resolve({ version: 2 }),
  )
  expect(await commitOwnerVisibility('z', input, resolve, write)).toEqual({
    status: 'forbidden',
  })
  expect(write).not.toHaveBeenCalled()
  expect(await commitOwnerVisibility('s', input, () => Promise.resolve(undefined), write)).toEqual({
    status: 'forbidden',
  })
  expect(write).not.toHaveBeenCalled()
  expect(await commitOwnerVisibility('s', input, resolve, write)).toEqual({
    status: 'conflict',
  })
  expect(write).toHaveBeenCalledExactlyOnceWith(input, 2)
  expect(resolve).toHaveBeenLastCalledWith('s', 'o')
  const personal = { ...input, ownerId: 's' }
  const personalResolve = vi.fn(() => Promise.resolve({}))
  const accepted = vi.fn(() => Promise.resolve(true))
  expect(await commitOwnerVisibility('s', personal, personalResolve, accepted)).toEqual({
    status: 'ok',
  })
  expect(personalResolve).toHaveBeenCalledExactlyOnceWith('s', undefined)
  expect(accepted).toHaveBeenCalledExactlyOnceWith(personal, null)
})

test('history combination requires matching snapshots and respects the branch budget', () => {
  const start = initialVersionState('r', 'a', 10)
  if (!start) throw new Error('expected repository')
  const commit = {
    id: 'v',
    repositoryId: 'r',
    rootRepositoryId: 'r',
    parentId: null,
    authorId: 'a',
    committedAt: 10,
    message: 'm',
    snapshot: [],
  }
  expect(combineHistory([commit], [{ ...commit }])).toEqual([commit])
  expect(combineHistory([commit], [{ ...commit, message: 'other' }])).toBeUndefined()
  expect(historyOf({ ...start, commits: [commit, commit] }, 'v')).toBeUndefined()
  const branches = Array.from({ length: 12 }, (_, i) => ({ ...start.branches[0], name: String(i) }))
  expect(withinVersionLimits({ ...start, branches })).toBe(true)
  expect(withinVersionLimits({ ...start, branches: [...branches, ...start.branches] })).toBe(false)
})

test('announcement replays and hidden records never create another write', async () => {
  const record = { id: 'a', title: 'T', body: 'B', version: 1, state: 'published' } as const
  const source = { ownerId: 'o', repositoryId: 'r', id: 'a' }
  const store = { read: () => Promise.resolve(record), save: vi.fn() }
  const access = { canManage: true, archived: false }
  expect(
    await manageAnnouncement(
      { ...source, action: 'publish', title: 'T', body: 'B' },
      access,
      store,
    ),
  ).toEqual({ status: 'ok', record })
  expect(
    await manageAnnouncement({ ...source, action: 'withdraw', version: 2 }, access, store),
  ).toEqual({ status: 'conflict' })
  expect(store.save).not.toHaveBeenCalled()
  expect(
    await manageAnnouncement({ ...source, action: 'withdraw', version: 1 }, access, store),
  ).toEqual({ status: 'ok' })
  expect(store.save).toHaveBeenCalledExactlyOnceWith({ ...record, version: 2, state: 'withdrawn' })
})

test('restricted adoption rejects unrelated subjects before loading private data', async () => {
  const store = { read: vi.fn(() => Promise.resolve(undefined)), save: vi.fn() }
  const facts = { id: 'a', sourceSubject: 'u', title: 'T' }
  const access = { canManage: true, archived: false, subject: 'v' }
  expect(await manageRestrictedAnnouncement({ action: 'adopt' }, facts, access, store)).toEqual({
    status: 'forbidden',
  })
  expect(store.read).not.toHaveBeenCalled()
  expect(store.save).not.toHaveBeenCalled()
})

test('missing evidence blocks writes but cannot prevent withdrawing previously published material', async () => {
  const target = { ownerId: 'o', repositoryId: 'r', id: 'k' }
  const evidence = { fileId: 'file', revisionId: 'version' }
  const draft = { ...target, evidence, action: 'draft', title: 'title', claim: 'fact' } as const
  const save = vi.fn()
  const evidenceExists = vi.fn(() => Promise.resolve(false))
  const deps: KnowledgeEntryDependencies = {
    unitOfWork: { run: (work) => work({ [transactionScopeBrand]: true }) },
    repository: () =>
      Promise.resolve({
        ownerId: 'o',
        ownerGeneration: 1,
        archived: false,
        ownerAccess: { canManage: true },
      }),
    store: () => ({ read: () => Promise.resolve(undefined), save }),
    evidenceExists,
  }
  expect(await operateKnowledgeEntry('u', draft, deps)).toEqual({ status: 'invalid' })
  expect(save).not.toHaveBeenCalled()
  const published = {
    id: 'k',
    title: 'title',
    claim: 'fact',
    version: 3,
    state: 'published',
    evidence,
  } as const
  expect(
    await operateKnowledgeEntry(
      'u',
      { ...target, action: 'withdraw', version: 3 },
      { ...deps, store: () => ({ read: () => Promise.resolve(published), save }) },
    ),
  ).toEqual({ status: 'ok' })
  expect(evidenceExists).toHaveBeenCalledTimes(1)
  expect(save).toHaveBeenCalledExactlyOnceWith({ ...published, state: 'withdrawn', version: 4 })
})

test('ranking filters removed evidence before similarity and breaks ties by source position', () => {
  const similarity = vi.fn(() => 0)
  const row = { id: 'a', position: 1, version: 1, at: 42, text: 'Line Bot' }
  const result = rankEvidence(
    () => similarity,
    [row, { id: 'secret', removed: true }, { ...row, id: 'b', position: 2 }],
    'LINE BOT',
    2,
  )
  expect(result.map((hit) => hit.id)).toEqual(['b', 'a'])
  expect(similarity).toHaveBeenCalledTimes(2)
})

test('independent visibility operations keep their identifiers, bounds and statuses', () => {
  expect([
    projectSetVisibilityContract.operationId,
    repositorySetVisibilityContract.operationId,
  ]).toEqual(['project.project.setVisibility', 'repository.repository.setVisibility'])
  for (const contract of [projectSetVisibilityContract, repositorySetVisibilityContract]) {
    const input = { subject: 'u', ownerId: 'o', id: 'x', version: 0, visible: false }
    expect(safeParse(contract.input, input).success).toBe(true)
    for (const version of [-1, 0.25, 2147483647])
      expect(safeParse(contract.input, { ...input, version }).success).toBe(false)
    expect(safeParse(contract.output, { status: 'conflict' }).success).toBe(true)
    expect(safeParse(contract.output, { status: 'unknown' }).success).toBe(false)
  }
})

test('application commands cannot mutate a named input through a field or nested roster', () => {
  const file = 'src/contexts/governance/application/organization-manage-teams.command.ts'
  for (const expression of [
    'state.version++',
    'state.teams[0].name = "a"',
    'state.teams.push(team)',
    'delete state.teams[0].parentTeamId',
  ]) {
    expect(
      inspectLayer(file, 'function decide(state: Account){' + expression + '}').errors,
    ).toContain('direct parameter mutation state')
  }
  expect(
    inspectLayer(
      file,
      'function decide(state: Account){return {...state, version:state.version+1}}',
    ).errors,
  ).toEqual([])
})

test('keep transport and provider types out of application contracts', () => {
  const path = 'src/contexts/collaboration/'
  const file = (role: string) =>
    path +
    (role === 'in-port'
      ? 'ports/inbound'
      : role === 'out-port'
        ? 'ports/outbound'
        : 'application') +
    '/project-example.' +
    role +
    '.ts'
  for (const [role, source, error] of [
    ['out-port', "import type { Bot } from 'grammy'", 'provider dependency grammy'],
    ['in-port', 'type Run = (input: Request) => void', 'transport type Request'],
    ['command', 'type Run = Promise<globalThis.Response>', 'transport type Response'],
    [
      'out-port',
      "type Tx = import('firebase/firestore').Transaction",
      'provider dependency firebase/firestore',
    ],
    [
      'handler',
      "import type { Client as Bot } from '@line/bot-sdk'",
      'provider dependency @line/bot-sdk',
    ],
    [
      'query',
      "export type { X } from '@tanstack/react-start'",
      'provider dependency @tanstack/react-start',
    ],
  ])
    expect(inspectLayer(file(role), source).errors).toContain(error)
  expect(
    inspectLayer(file('in-port'), "type Run = (input: ProjectRequest) => Promise<'Response'>")
      .errors,
  ).toEqual([])
})
