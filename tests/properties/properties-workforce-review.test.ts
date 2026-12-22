import { expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { operateHuman } from '../../src/contexts/operations/application/workforce-manage-human.command.ts'
import { humanContract } from '../../src/contexts/operations/contracts/workforce-human-human.contract.ts'
import type {
  Access,
  HumanRecord,
} from '../../src/contexts/operations/contracts/workforce-public.api.ts'
import type { HumanRecords } from '../../src/contexts/operations/contracts/workforce-persistence.api.ts'

const actions = [
  'approveLeave',
  'rejectLeave',
  'cancelLeave',
  'approveCorrection',
  'rejectCorrection',
  'cancelCorrection',
] as const
type ReviewAction = (typeof actions)[number]
type Scenario = {
  name: string
  subject?: string
  now?: number
  organization?: boolean
  access?: Partial<Access>
  record?: Partial<HumanRecord>
  expected: Array<ReviewAction>
  visible?: boolean
}
const scope = {
  ownerId: 'organization:test',
  repositoryId: 'eef02e1d-372e-4b8c-9034-baf903f77c0f',
  expectedOwnerGeneration: 3,
}
const requestId = '9ddc51ab-91d8-4d22-b032-9474f47a6cf2'
const leave: HumanRecord = {
  id: 'a'.repeat(64),
  subject: 'member',
  kind: 'leave',
  status: 'pending',
  from: 40,
  until: 50,
  requestedAt: 30,
}
const scenarios: Array<Scenario> = [
  { name: 'before the recorded request', now: 29, expected: [] },
  { name: 'at the recorded request', now: 30, expected: ['approveLeave', 'rejectLeave'] },
  {
    name: 'other member correction',
    record: { kind: 'correction', from: 20, until: 25 },
    expected: ['approveCorrection', 'rejectCorrection'],
  },
  {
    name: 'correction requester',
    record: { kind: 'correction', from: 20, until: 25 },
    subject: 'member',
    expected: ['cancelCorrection'],
  },
  { name: 'manager is the requester', subject: 'member', expected: ['cancelLeave'] },
  {
    name: 'ordinary member is the requester',
    subject: 'member',
    access: { canManage: false },
    expected: ['cancelLeave'],
  },
  {
    name: 'ordinary member cannot see another requester',
    access: { canManage: false },
    expected: [],
    visible: false,
  },
  { name: 'archived scope', access: { archived: true }, expected: [] },
  { name: 'personal scope', subject: 'member', organization: false, expected: [] },
  { name: 'terminal decision', record: { status: 'approved' }, expected: [] },
  { name: 'missing request end', record: { until: undefined }, expected: [] },
  {
    name: 'open movement is not a request',
    record: { kind: 'movement', status: 'open' },
    expected: [],
  },
]
function setup(scenario: Scenario) {
  const subject = scenario.subject ?? 'manager'
  const row: HumanRecord = { ...leave, ...scenario.record }
  const access: Access = {
    canManage: true,
    archived: false,
    ownerGeneration: scope.expectedOwnerGeneration,
    ...scenario.access,
  }
  const commit = vi.fn<HumanRecords['commit']>()
  const list = vi.fn<HumanRecords['list']>((owner) =>
    Promise.resolve(owner === undefined || owner === row.subject ? [row] : []),
  )
  const records = vi.fn((): HumanRecords => ({
    list,
    commit,
    get: () => Promise.resolve(row),
    movement: () => Promise.resolve(undefined),
    clearMovement: () => undefined,
    session: () => Promise.resolve(undefined),
    open: () => Promise.resolve(undefined),
    receipt: () => Promise.resolve(undefined),
    key: JSON.stringify,
  }))
  return {
    row,
    subject,
    list,
    commit,
    input: {
      ...scope,
      ...(scenario.organization === false && { ownerId: 'member' }),
      expectedSubject: subject,
    },
    ports: {
      access: () => Promise.resolve(access),
      records,
      isOrganization: () => scenario.organization ?? true,
      now: () => scenario.now ?? 31,
    },
  }
}

it.each(scenarios)('publishes only executable fresh review intents: $name', async (scenario) => {
  // Workforce model: another member's request may be decided by a manager,
  // the requester may cancel, and only an eligible pending request may transition.
  // The source output parser must preserve that affordance, not a UI-predicted policy.
  const { input, row, ports, subject, commit } = setup(scenario)
  const result = v.parse(
    humanContract.actions.list.output,
    await operateHuman(subject, { ...input, action: 'list' }, ports),
  )
  expect(result).toMatchObject({
    status: 'ok',
    rows:
      scenario.visible === false ? [] : [{ id: row.id, availableReviewActions: scenario.expected }],
  })
  expect(commit).not.toHaveBeenCalled()
  for (const action of actions) {
    const observed = await operateHuman(
      subject,
      v.parse(humanContract.input, { ...input, action, targetId: row.id, requestId }),
      ports,
    )
    // Each call represents an independent fresh attempt against the same fixture.
    const allowed = scenario.expected.includes(action)
    expect(observed.status === 'ok').toBe(allowed)
    expect(commit).toHaveBeenCalledTimes(allowed ? 1 : 0)
    commit.mockClear()
  }
})

it('does not publish capabilities or apply stale identity and ownership intents', async () => {
  const { input, ports, subject, row, list, commit } = setup(scenarios[1])
  for (const [stale, status] of [
    [{ ...input, expectedSubject: 'former' }, 'forbidden'],
    [{ ...input, expectedOwnerGeneration: 2 }, 'conflict'],
  ] as const) {
    expect(await operateHuman(subject, { ...stale, action: 'list' }, ports)).toEqual({ status })
    expect(
      await operateHuman(
        subject,
        {
          ...stale,
          action: 'approveLeave',
          targetId: row.id,
          requestId,
        },
        ports,
      ),
    ).toEqual({ status })
  }
  expect(list).not.toHaveBeenCalled()
  expect(commit).not.toHaveBeenCalled()
})

it('does not treat a previous list capability as authority after revocation', async () => {
  const { input, ports, subject, row, commit } = setup(scenarios[1])
  const result = v.parse(
    humanContract.actions.list.output,
    await operateHuman(subject, { ...input, action: 'list' }, ports),
  )
  expect(result).toMatchObject({
    status: 'ok',
    rows: [{ availableReviewActions: ['approveLeave', 'rejectLeave'] }],
  })
  const previousAccess = await ports.access()
  expect(
    await operateHuman(
      subject,
      {
        ...input,
        action: 'approveLeave',
        targetId: row.id,
        requestId,
      },
      {
        ...ports,
        access: () => Promise.resolve({ ...previousAccess, canManage: false }),
      },
    ),
  ).toEqual({ status: 'forbidden' })
  expect(commit).not.toHaveBeenCalled()
})
