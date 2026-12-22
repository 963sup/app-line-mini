import { expect, it } from 'vitest'
import { isOrganizationId } from '../../src/contexts/governance/contracts/organization-public.api.ts'
import { eligibleForGroupDelivery } from '../../src/contexts/collaboration/contracts/repository-application.api.ts'
import {
  mayDeliverLineGroupNotification,
  notifyLineGroupOfIssueClosure,
} from '../../src/contexts/communication/contracts/notification-application.api.ts'
import type { LineGroupClosure } from '../../src/contexts/communication/contracts/notification-public.api.ts'
import { manageGroupSettings } from '../../src/contexts/communication/contracts/channel-application.api.ts'
import { resolveLineResource } from '../../src/contexts/communication/application/channel-resolve-line-resource.query.ts'
import type { GroupBinding } from '../../src/contexts/communication/contracts/channel-persistence.api.ts'

const organizationId = 'organization:10000000-0000-4000-8000-000000000001'
const resource = { kind: 'Repository', id: 'repo' } as const
const event = { id: 'closure', repositoryId: resource.id, number: 1, occurredAt: 2 }
const target = { repositoryId: resource.id, revision: 'revision', groupId: 'group' }

function snapshot(ownerId: string, publicSummary = true, archived = false) {
  return {
    ownerId,
    incarnation: '1',
    public: publicSummary,
    archived,
    organizationOwned: isOrganizationId(ownerId),
  }
}

function bindingFor(ownerId: string): GroupBinding {
  return {
    resource,
    ownerId,
    incarnation: '1',
    groupId: target.groupId,
    subject: 'manager',
    revision: target.revision,
    state: 'active',
    capturedAt: 1,
    activatedAt: 1,
    capabilities: { 'issue-closed': 1 },
  }
}

it('agrees on current source eligibility when enrolling and delivering a closure', async () => {
  // Deliberately supply an apparently active matching capability, even for
  // invalid personal/malformed snapshots: denial cannot rely on a stale flag.
  const cases = [
    { state: snapshot(organizationId), accepted: true },
    { state: snapshot(organizationId, false), accepted: false },
    { state: snapshot(organizationId, true, true), accepted: false },
    { state: snapshot('personal-user'), accepted: false },
    { state: snapshot('organization:o'), accepted: false },
  ]
  for (const { state, accepted } of cases) {
    const rows: Array<LineGroupClosure> = []
    const sources = {
      repository: () =>
        Promise.resolve({
          ownerId: state.ownerId,
          incarnation: state.incarnation,
          eligible: eligibleForGroupDelivery(state),
        }),
      bindings: () => Promise.resolve([bindingFor(state.ownerId)]),
      isPresent: () => Promise.resolve(true),
    }
    await notifyLineGroupOfIssueClosure(event, sources, (row) => rows.push(row))
    expect(
      {
        staged: rows.length,
        delivery: await mayDeliverLineGroupNotification(target, sources),
      },
      state.ownerId,
    ).toEqual({ staged: accepted ? 1 : 0, delivery: accepted })
  }
})

it('separately rechecks binding incarnation, capability, presence and current source at delivery', async () => {
  let state = snapshot(organizationId)
  let binding = bindingFor(organizationId)
  let present = true
  const sources = {
    repository: () =>
      Promise.resolve({
        ownerId: state.ownerId,
        incarnation: state.incarnation,
        eligible: eligibleForGroupDelivery(state),
      }),
    bindings: () => Promise.resolve([binding]),
    isPresent: () => Promise.resolve(present),
  }
  const rows: Array<LineGroupClosure> = []
  await notifyLineGroupOfIssueClosure(event, sources, (row) => rows.push(row))
  expect(rows).toEqual([
    { ...target, ownerId: organizationId, eventId: event.id, number: event.number },
  ])
  const mayDeliver = () => mayDeliverLineGroupNotification(target, sources)
  expect(await mayDeliver()).toBe(true)
  present = false
  expect(await mayDeliver()).toBe(false)
  present = true
  binding = { ...binding, capabilities: {} }
  expect(await mayDeliver()).toBe(false)
  binding = bindingFor(organizationId)
  state = { ...state, incarnation: '2' }
  expect(await mayDeliver()).toBe(false)
  state = snapshot(organizationId, false)
  expect(await mayDeliver()).toBe(false)
  state = snapshot(organizationId, true, true)
  expect(await mayDeliver()).toBe(false)
})

it('offers source-approved group delivery only within the Channel repository capability registry', async () => {
  const settings: Parameters<typeof manageGroupSettings>[2] = {
    bindings: () => Promise.resolve([]),
    isPresent: () => Promise.resolve(true),
    bind: () => Promise.reject(Error('unexpected bind')),
    update: () => {
      throw Error('unexpected update')
    },
    remove: () => {
      throw Error('unexpected remove')
    },
    recordChange: () => {
      throw Error('unexpected record')
    },
  }
  for (const ownerId of [organizationId, 'personal-user', 'organization:o']) {
    const state = snapshot(ownerId)
    const subject = ownerId === organizationId ? 'manager' : ownerId
    const result = await manageGroupSettings(
      subject,
      { kind: 'scoped', data: { action: 'inspect', resource } },
      settings,
      {
        resolve: (scope, actor) =>
          resolveLineResource(scope, actor, {
            repository: () => Promise.resolve(state),
            account: () => Promise.resolve({ manageable: true }),
            project: () => Promise.resolve(undefined),
            userExists: () => Promise.resolve(true),
          }),
        workAccess: () => Promise.resolve(undefined),
        canEnableGroupCheckIn: () => false,
        eligibleForGroupDelivery,
        now: () => 2,
      },
    )
    expect(result).toEqual({
      status: 'ok',
      bindings: [],
      available: ownerId === organizationId ? ['issue-closed'] : [],
    })
  }
})
