import { expect, test } from 'vitest'
import { transactionScopeBrand } from '../../src/core/transaction/transaction-scope.core.ts'
import type { UnitOfWork } from '../../src/core/transaction/transaction-unit-of-work.core.ts'
import { claimUsername } from '../../src/contexts/governance/application/organization-change-username.command.ts'
import { operateAccountSlug } from '../../src/contexts/governance/application/organization-slug.command.ts'
import { listAddresses } from '../../src/contexts/governance/application/organization-list-addresses.query.ts'
import {
  lookupManagedUsername,
  resolveUsername,
} from '../../src/contexts/governance/application/organization-read-username.query.ts'
import type { UsernameStore } from '../../src/contexts/governance/ports/outbound/organization-username-store.out-port.ts'
import type { SlugStore } from '../../src/contexts/governance/ports/outbound/organization-slug-store.out-port.ts'
import type {
  UsernameReceipt,
  UsernameState,
  UsernameTarget,
} from '../../src/contexts/governance/domain/organization-account-addressing.aggregate.ts'

const subject = 'owner'
const id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const ownerId = 'organization:' + id
const target = { kind: 'Organization' as const, id: ownerId }
const run: UnitOfWork['run'] = (work) => work({ [transactionScopeBrand]: true })

function accountNames() {
  const roster = { members: [subject], directOwners: [subject] }
  const aliases = new Map<string, UsernameTarget>([
    ['alpha', target],
    ['taken', { kind: 'User', id: 'other' }],
  ])
  const receipts = new Map<string, UsernameReceipt>()
  const writes: Array<string> = []
  let current: UsernameState = { name: 'alpha', version: 1 }
  const store: UsernameStore = {
    account: (key) =>
      Promise.resolve(
        key.kind === 'User' && key.id === subject
          ? { current: { name: null, version: 0 } }
          : key.kind === target.kind && key.id === ownerId
            ? { current, ownership: roster }
            : undefined,
      ),
    binding: (key) => Promise.resolve(aliases.get(key) ?? null),
    receipt: (actor, request) => Promise.resolve(receipts.get(actor + '/' + request)),
    reserve(key, value) {
      aliases.set(key, value)
      writes.push(key)
    },
    update(key, value) {
      current = value
      writes.push(key.id)
    },
    record(actor, request, receipt) {
      receipts.set(actor + '/' + request, receipt)
      writes.push(request)
    },
  }
  return { store, roster, writes }
}

test('username conflicts preserve the previous alias and revoke management independently of lookup', async () => {
  const { store, roster, writes } = accountNames()
  const command = { subject, target, username: 'Beta', expectedVersion: 1, requestId: 'rename' }
  const claim = (input: typeof command) => claimUsername(subject, input, { run }, () => store)
  const inspect = () => lookupManagedUsername(subject, target, run, () => store)
  expect(await claim({ ...command, username: 'taken' })).toEqual({ status: 'conflict' })
  expect(await claim({ ...command, expectedVersion: 0 })).toEqual({ status: 'conflict' })
  expect(await claim({ ...command, subject: 'other' })).toEqual({ status: 'forbidden' })
  expect(writes).toEqual([])
  expect(await claim(command)).toEqual({ status: 'ok', username: 'beta', version: 2 })
  expect(await claim({ ...command, username: 'gamma' })).toEqual({ status: 'conflict' })
  expect(await inspect()).toEqual({ status: 'current', username: 'beta', target, version: 2 })
  roster.directOwners = []
  expect(await inspect()).toEqual({ status: 'not-found' })
  expect(await claim(command)).toEqual({ status: 'forbidden' })
  expect(await resolveUsername(subject, 'alpha', store)).toEqual({
    status: 'redirect',
    target,
    username: 'beta',
  })
  roster.members = []
  expect(await resolveUsername(subject, 'alpha', store)).toEqual({ status: 'not-found' })
  expect(writes).toEqual(['beta', ownerId, 'rename'])
})

test('bulk addresses hide a transferred repository and suppress every segment after roster loss', async () => {
  const orgKey = JSON.stringify(['Organization', ownerId])
  const childKey = JSON.stringify(['Organization', ownerId, 'Repository', id, '4'])
  const owner = { name: 'alpha', members: [subject] }
  const repo = { ownerId, ownerGeneration: 4 }
  const query = () =>
    listAddresses(
      subject,
      {
        subject,
        targets: [target, { kind: 'Repository', ownerId, id }],
      },
      run,
      () => ({
        store: {
          accounts: () => Promise.resolve(new Map([[orgKey, owner]])),
          children: () => Promise.resolve(new Map([[childKey, 'project']])),
        },
        readableMany: () => Promise.resolve(new Map([[id, repo]])),
        readAccounts: () => Promise.resolve(new Map()),
      }),
    )
  const org = { username: 'alpha', slug: null }
  expect(await query()).toEqual({
    status: 'ok',
    addresses: [org, { username: 'alpha', slug: 'project' }],
  })
  repo.ownerId = 'another'
  expect(await query()).toEqual({ status: 'ok', addresses: [org, null] })
  owner.members = []
  expect(await query()).toEqual({ status: 'ok', addresses: [null, null] })
})

test('team slug claim is recorded once and a new incarnation cannot read or replay it', async () => {
  const { store: names, roster } = accountNames()
  const team = {
    id: ownerId + '/' + id,
    ownerAccountId: ownerId,
    name: 'ops',
    members: [subject],
    incarnation: 'g1',
  }
  const writes: Array<string> = []
  const bindings = new Map<string, Parameters<SlugStore['reserve']>[1]>()
  const namesByTarget = new Map<string, Parameters<SlugStore['update']>[1]>()
  const receipts = new Map<string, Parameters<SlugStore['record']>[2]>()
  const store: SlugStore = {
    binding: (key) => Promise.resolve(bindings.get(key) ?? null),
    current: (key) => Promise.resolve(namesByTarget.get(key)),
    receipt: (actor, key) => Promise.resolve(receipts.get(actor + '/' + key)),
    reserve(key, value) {
      bindings.set(key, value)
      writes.push('reserve')
    },
    update(key, value) {
      namesByTarget.set(key, value)
      writes.push('update')
    },
    record(actor, key, value) {
      receipts.set(actor + '/' + key, value)
      writes.push('record')
    },
  }
  const attempt = (input: Parameters<typeof operateAccountSlug>[1]) =>
    operateAccountSlug(subject, input, {
      work: { run },
      snapshot: run,
      sources: () => ({
        names,
        store,
        readAccount: () => Promise.resolve({ ...roster, id: ownerId, version: 1, teams: [team] }),
        permission: () => Promise.resolve(undefined),
      }),
    })
  const scope = { collection: 'Team' as const, subject }
  const edit = {
    ...scope,
    action: 'change' as const,
    ownerId,
    id,
    generation: 'g1',
    requestId: 'slug',
    slug: 'crew',
    expectedVersion: 0,
  }
  const read = () => attempt({ ...scope, action: 'read', ownerId, id })
  const resolve = () => attempt({ ...scope, action: 'resolve', username: 'alpha', slug: 'crew' })
  const current = { status: 'ok', generation: 'g1', slug: 'crew', version: 1 }
  expect(await attempt(edit)).toMatchObject(current)
  expect(await attempt(edit)).toMatchObject(current)
  expect(await read()).toMatchObject(current)
  expect(await resolve()).toMatchObject(current)
  team.incarnation = 'g2'
  expect(await attempt(edit)).toEqual({ status: 'conflict' })
  expect(await read()).toMatchObject({ status: 'ok', generation: 'g2', slug: null, version: 0 })
  expect(await resolve()).toEqual({ status: 'not-found' })
  team.members = []
  expect(await read()).toMatchObject({ status: 'ok', generation: 'g2', slug: null, version: 0 })
  roster.directOwners = []
  expect(await read()).toEqual({ status: 'not-found' })
  expect(writes).toEqual(['reserve', 'update', 'record'])
})

test('a repository grant exposes only its own address, never the organization or another repository', async () => {
  const row = { ownerId, ownerGeneration: 1, name: 'Shared.repo' }
  const lookup = () =>
    listAddresses(
      subject,
      { subject, targets: [target, { kind: 'Repository', ownerId, id }] },
      run,
      () => ({
        store: {
          accounts: () =>
            Promise.resolve(
              new Map([
                [JSON.stringify(['Organization', ownerId]), { name: 'private-org', members: [] }],
              ]),
            ),
          children: () => Promise.resolve(new Map()),
        },
        readableMany: () => Promise.resolve(new Map([[id, row]])),
        readAccounts: () => Promise.resolve(new Map()),
      }),
    )
  expect(await lookup()).toEqual({
    status: 'ok',
    addresses: [null, { username: 'private-org', slug: 'Shared.repo' }],
  })
  row.ownerId = 'transferred'
  expect(await lookup()).toEqual({ status: 'ok', addresses: [null, null] })
})
