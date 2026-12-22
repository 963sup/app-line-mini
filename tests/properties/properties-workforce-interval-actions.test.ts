import { expect, it, vi } from 'vitest'
import * as v from 'valibot'
import {
  operateHuman,
  toggleBreak,
} from '../../src/contexts/operations/application/workforce-manage-human.command.ts'
import { humanContract } from '../../src/contexts/operations/contracts/workforce-human-human.contract.ts'
import type { Access } from '../../src/contexts/operations/contracts/workforce-public.api.ts'
import type { HumanRecords } from '../../src/contexts/operations/contracts/workforce-persistence.api.ts'

const actor = 'member'
const scope = {
  ownerId: 'organization:test',
  repositoryId: 'eef02e1d-372e-4b8c-9034-baf903f77c0f',
  expectedSubject: actor,
  expectedOwnerGeneration: 3,
}
const requestId = '9ddc51ab-91d8-4d22-b032-9474f47a6cf2'
const origin = { ownerId: scope.ownerId, repositoryId: scope.repositoryId, ownerGeneration: 3 }
const destination = { ownerId: 'organization:other', repositoryId: 'another', ownerGeneration: 4 }
const breakRow = {
  id: 'b'.repeat(64),
  subject: actor,
  kind: 'break',
  from: 10,
  requestedAt: 10,
  status: 'open',
} as const
const movementRow = {
  ...breakRow,
  id: 'a'.repeat(64),
  kind: 'movement',
  destination,
} as const
const journey = { id: movementRow.id, from: 10, origin, destination }
const start = { action: 'startBreak' } as const
const end = { action: 'endBreak', targetId: breakRow.id } as const
const cancel = { action: 'cancelMovement', targetId: movementRow.id } as const
type Action = typeof start | typeof end | typeof cancel
type Active = Awaited<ReturnType<HumanRecords['open']>>
type Journey = Awaited<ReturnType<HumanRecords['movement']>>
type Scenario = {
  name: string
  currentBreak?: Active
  currentMovement?: Active
  movement?: Journey
  now?: number
  archived?: boolean
  expected: ReadonlyArray<Action>
}
const cases: Array<Scenario> = [
  { name: 'empty current pointers despite historical rows', expected: [start] },
  {
    name: 'break and journey at start boundary',
    currentBreak: breakRow,
    currentMovement: movementRow,
    movement: journey,
    now: 10,
    expected: [end, cancel],
  },
  {
    name: 'clock before both starts',
    currentBreak: breakRow,
    currentMovement: movementRow,
    movement: journey,
    now: 9,
    expected: [],
  },
  {
    name: 'invalid movement without destination',
    currentMovement: { ...movementRow, destination: undefined },
    expected: [start],
  },
  {
    name: 'global journey does not match source generation',
    currentMovement: movementRow,
    movement: { ...journey, origin: { ...origin, ownerGeneration: 2 } },
    expected: [start],
  },
  { name: 'global journey absent', currentMovement: movementRow, expected: [start] },
  { name: 'historical movement without current pointer', movement: journey, expected: [start] },
  {
    name: 'archived',
    archived: true,
    currentBreak: breakRow,
    currentMovement: movementRow,
    movement: journey,
    expected: [],
  },
  { name: 'invalid clock', now: -1, expected: [] },
  {
    name: 'other subject in active break',
    currentBreak: { ...breakRow, subject: 'someone-else' },
    expected: [],
  },
  {
    name: 'closed interval cannot be ended',
    currentBreak: { ...breakRow, until: 10 },
    expected: [],
  },
]

function setup(scenario: Scenario) {
  const commit = vi.fn<HumanRecords['commit']>()
  const clear = vi.fn<HumanRecords['clearMovement']>()
  const list = vi.fn<HumanRecords['list']>(() => Promise.resolve([breakRow, movementRow]))
  const open = vi.fn<HumanRecords['open']>((_subject, kind) =>
    Promise.resolve(kind === 'break' ? scenario.currentBreak : scenario.currentMovement),
  )
  const movement = vi.fn<HumanRecords['movement']>(() => Promise.resolve(scenario.movement))
  const access: Access = {
    ownerGeneration: 3,
    archived: scenario.archived ?? false,
    canManage: false,
  }
  const ports = {
    access: () => Promise.resolve(access),
    records: (): HumanRecords => ({
      list,
      open,
      movement,
      commit,
      clearMovement: clear,
      get: () => Promise.resolve(undefined),
      session: () => Promise.resolve(undefined),
      receipt: () => Promise.resolve(undefined),
      key: () => 'c'.repeat(64),
    }),
    isOrganization: () => true,
    now: () => scenario.now ?? 11,
  }
  return { ports, list, open, movement, commit, clear }
}

it.each(cases)('projects fresh interval intents from current facts: $name', async (scenario) => {
  // Workforce model: active pairing, same journey, valid nondecreasing time.
  // Historical records may be visible without being the active record.
  const { ports, list, open, commit, clear, movement } = setup(scenario)
  const result = v.parse(
    humanContract.actions.list.output,
    await operateHuman(actor, { ...scope, action: 'list' }, ports),
  )
  expect(result).toMatchObject({
    status: 'ok',
    rows: [{ id: breakRow.id }, { id: movementRow.id }],
    availableIntervalActions: scenario.expected,
  })
  expect(commit).not.toHaveBeenCalled()
  expect(clear).not.toHaveBeenCalled()
  expect(list).toHaveBeenCalledTimes(1)
  expect(open).toHaveBeenCalledTimes(scenario.archived ? 0 : 2)
  expect(movement).toHaveBeenCalledTimes(
    !scenario.archived && scenario.currentMovement?.destination ? 1 : 0,
  )
  for (const intent of [start, end, cancel]) {
    // Independent fresh attempts, not replayed receipts.
    const accepted = scenario.expected.some((candidate) => candidate.action === intent.action)
    const command = await operateHuman(actor, { ...scope, ...intent, requestId }, ports)
    expect(command.status === 'ok').toBe(accepted)
    expect(commit).toHaveBeenCalledTimes(accepted ? 1 : 0)
    expect(clear).toHaveBeenCalledTimes(accepted && intent.action === 'cancelMovement' ? 1 : 0)
    commit.mockClear()
    clear.mockClear()
  }
})

it('revalidates the current activity after a previously advertised intent', async () => {
  const { ports, commit, clear } = setup(cases[1])
  const result = await operateHuman(actor, { ...scope, action: 'list' }, ports)
  expect(result).toMatchObject({ status: 'ok', availableIntervalActions: [end, cancel] })
  const fresh = setup({ name: 'revoked', expected: [] })
  expect(await operateHuman(actor, { ...scope, ...cancel, requestId }, fresh.ports)).toEqual({
    status: 'conflict',
  })
  expect(await operateHuman(actor, { ...scope, ...end, requestId }, fresh.ports)).toEqual({
    status: 'conflict',
  })
  expect(commit).not.toHaveBeenCalled()
  expect(clear).not.toHaveBeenCalled()
  expect(fresh.commit).not.toHaveBeenCalled()
  expect(fresh.clear).not.toHaveBeenCalled()
})

it('rejects standalone movement commands before receipt lookup', () => {
  for (const intent of [
    { action: 'startMovement' },
    { action: 'endMovement', targetId: movementRow.id },
  ])
    expect(v.safeParse(humanContract.input, { ...scope, ...intent, requestId }).success).toBe(false)
})

it.each([undefined, breakRow])(
  'reads the active break once per group transaction',
  async (currentBreak) => {
    const { ports, open, commit } = setup({ name: 'group', currentBreak, expected: [] })
    const result = await toggleBreak(
      ports.records(),
      actor,
      { ...(await ports.access()), ownerId: scope.ownerId },
      { ...scope, requestId, requestedAt: 11 },
      12,
    )
    expect(result.status).toBe(currentBreak ? 'ended' : 'started')
    expect(commit).toHaveBeenCalledTimes(1)
    expect(open).toHaveBeenCalledTimes(1)
  },
)
