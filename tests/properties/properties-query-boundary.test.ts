import { parse } from 'valibot'
import { workforceKeys } from '../../src/interfaces/app/features/workforce/workforce-query-keys.model.ts'
import { refreshFamilies } from '../../src/interfaces/app/query/query-refresh.model.ts'
import { repositoryActivityContract } from '../../src/contexts/operations/contracts/workforce-activity-repository-activity.contract.ts'
import { operateParticipation } from '../../src/contexts/operations/application/workforce-operate-participation.command.ts'
import { MutationObserver, QueryClient, QueryObserver, onlineManager } from '@tanstack/react-query'
import { expect, it, vi } from 'vitest'
import {
  groupKeys,
  groupMutationPolicy,
} from '../../src/interfaces/app/features/interaction/group-binding/interaction-group-request.model.ts'
import { updateAccountResourceQueries } from '../../src/interfaces/app/workflows/account-selection/account-selection-update-account-resource-queries.model.ts'

const group = 'C' + 'a'.repeat(32)
const resource = { kind: 'Repository', id: 'r' } as const

it.each([
  ['line.resources', group, 'report'],
  ['line.work', group, resource],
  ['interaction.line-group', resource.kind, resource.id],
] as const)(
  'clears %s on revocation, including disabled readers, only for the affected actor',
  (source, ...args) => {
    const client = new QueryClient()
    const key = [source, 'viewer', ...args]
    const other = [source, 'other', ...args]
    client.setQueryData(key, 'previously allowed')
    client.setQueryData(other, 'still allowed')
    const observer = new QueryObserver(client, { queryKey: key, enabled: false })
    const unsubscribe = observer.subscribe(() => {})
    try {
      updateAccountResourceQueries(client, 'viewer', 'owner', 'revoked')
      expect(observer.getCurrentResult().data).toBeUndefined()
      expect(client.getQueryData(other)).toBe('still allowed')
    } finally {
      unsubscribe()
      client.clear()
    }
  },
)

it('cancels an unfinished group work read before its old payload can refill the viewer cache', async () => {
  const client = new QueryClient()
  const key = groupKeys.work('viewer', group, resource)
  let request: AbortSignal | undefined
  const pending = client.fetchQuery({
    queryKey: key,
    queryFn: ({ signal }) => {
      request = signal
      return Promise.resolve('obsolete')
    },
  })
  updateAccountResourceQueries(client, 'viewer', 'owner', 'revoked')
  await Promise.allSettled([pending])
  expect(request?.aborted).toBe(true)
  expect(client.getQueryData(key)).toBeUndefined()
  client.clear()
})

it('does not queue a failed group command for automatic replay under later credentials', async () => {
  const initial = onlineManager.isOnline()
  const client = new QueryClient()
  client.mount()
  const failure = Error('outcome unknown')
  const write = vi.fn().mockRejectedValue(failure)
  const observer = new MutationObserver(client, { ...groupMutationPolicy, mutationFn: write })
  try {
    onlineManager.setOnline(false)
    const received = observer.mutate(undefined).catch((error: unknown) => error)
    expect(observer.getCurrentResult().isPaused).toBe(false)
    expect(await received).toBe(failure)
    onlineManager.setOnline(true)
    await client.resumePausedMutations()
    expect(write).toHaveBeenCalledTimes(1)
  } finally {
    onlineManager.setOnline(initial)
    client.unmount()
    client.clear()
  }
})

it.each(['list', 'participation'] as const)(
  'binds the %s read to the cache viewer even when filtering another member',
  async (action) => {
    const organization = 'organization:db68acaa-e310-4118-be29-e72a3c95d242'
    const repository = 'efbb6eed-8888-4321-8000-b94092000000'
    const { prefix, data } = workforceKeys.activityScope('manager', organization, repository)
    expect(prefix).toEqual(['repository.activity', 'manager', organization, repository])
    const request = parse(repositoryActivityContract.input, { ...data, action, member: 'member' })
    expect(request).toMatchObject({ expectedSubject: 'manager', member: 'member' })
    const unexpected = (): never => {
      throw Error('actor mismatch must fail before opening a transaction')
    }
    expect(
      await operateParticipation('member', request, {
        snapshot: unexpected,
        unitOfWork: { run: unexpected },
        authorize: unexpected,
        query: unexpected,
        command: unexpected,
        publish: unexpected,
        dispatch: unexpected,
        now: unexpected,
      }),
    ).toEqual({ status: 'forbidden' })
  },
)

it('reconciles the original viewer across repositories without reaching a different actor or organization', async () => {
  const client = new QueryClient()
  const target = { expectedSubject: 'manager', organizationId: 'org', member: 'worker' }
  const keys = [
    ['workforce.time.read', 'manager', 'org', target],
    ['repository.activity', 'manager', 'org', 'r1', null, { member: 'worker' }],
    ['repository.activity', 'manager', 'org', 'r2', 'receipt'],
    ['repository.activity', 'worker', 'org', 'r1'],
    ['repository.activity', 'manager', 'unrelated', 'r1'],
    ['workforce.time.read', 'worker', 'org'],
  ]
  for (const key of keys) client.setQueryData(key, 'before')
  await refreshFamilies(client, workforceKeys.timeViews(target))
  expect(keys.map((key) => client.getQueryState(key)?.isInvalidated)).toEqual([
    true,
    true,
    true,
    false,
    false,
    false,
  ])
  client.clear()
})
