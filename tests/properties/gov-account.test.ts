import { expect, it, vi } from 'vitest'
import { transactionScopeBrand } from '../../src/core/transaction/scope.ts'
import { changeUsername } from '../../src/contexts/governance/organization/application/commands/username/change-username.ts'
import { accessAccountSlug } from '../../src/contexts/governance/organization/application/commands/username/slug.ts'
import { listAddresses } from '../../src/contexts/governance/organization/application/queries/username/list-addresses.ts'
import {
  boundUsername,
  readUsername,
  resolveUsername,
} from '../../src/contexts/governance/organization/application/queries/username/read-username.ts'

const id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const owner = 'organization:' + id
const other = 'organization:bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
const target = { kind: 'Organization' as const, id: owner }
const subject = 'viewer'
const members = [subject]
const ownership = { members, directOwners: members }
const team = {
  id: owner + '/' + id,
  name: 'alpha',
  ownerAccountId: owner,
  members,
  incarnation: 'v2',
}
const facts = { ...ownership, id: owner, version: 1, teams: [team] }

function nameStore() {
  return {
    binding: vi.fn((name: string) =>
      Promise.resolve(name === 'new-name' || name === 'old-name' ? target : null),
    ),
    account: vi.fn(() => Promise.resolve({ current: { name: 'new-name', version: 2 }, ownership })),
    receipt: vi.fn(),
    reserve: vi.fn(),
    update: vi.fn(),
    record: vi.fn(),
  }
}

it('historical and canonical names require the same live account in all lookup modes', async () => {
  const store = nameStore()
  const redirect = { status: 'redirect', username: 'new-name', target }
  expect(await resolveUsername(subject, 'old-name', store)).toEqual(redirect)
  expect(await readUsername(subject, 'old-name', store)).toEqual({ ...redirect, version: 2 })
  expect(await boundUsername('old-name', store)).toEqual({ username: 'new-name', target })
  store.binding.mockImplementation((name) =>
    Promise.resolve(name === 'old-name' ? target : { ...target, id: other }),
  )
  expect(await resolveUsername(subject, 'old-name', store)).toEqual({ status: 'not-found' })
  expect(await readUsername(subject, 'old-name', store)).toEqual({ status: 'not-found' })
  expect(await boundUsername('old-name', store)).toBeUndefined()
})

it('rename replay reports the prior version without restoring an alias or surviving revocation', async () => {
  const input = { subject, target, username: 'old-name', expectedVersion: 0, requestId: 'claim' }
  const store = nameStore()
  store.receipt.mockResolvedValue({ target, name: input.username, expectedVersion: 0, version: 1 })
  expect(await changeUsername(subject, input, store)).toEqual({
    status: 'ok',
    username: input.username,
    version: 1,
  })
  store.account.mockResolvedValue({
    current: { name: 'new-name', version: 2 },
    ownership: { members, directOwners: [] },
  })
  expect(await changeUsername(subject, input, store)).toEqual({ status: 'forbidden' })
  expect(store.receipt).toHaveBeenCalledTimes(1)
  expect(store.reserve).not.toHaveBeenCalled()
  expect(store.record).not.toHaveBeenCalled()
  expect(store.update).not.toHaveBeenCalled()
})

it('bulk team lookup cannot borrow another roster even if a malformed row has the requested team id', async () => {
  const children = vi.fn(() => Promise.resolve(new Map<string, string>()))
  const list = (allowed: boolean) =>
    listAddresses(
      subject,
      {
        subject,
        targets: [
          { kind: 'Team', id, ownerId: owner },
          { kind: 'Team', id, ownerId: other },
        ],
      },
      (run) => run({ [transactionScopeBrand]: true }),
      () => ({
        store: {
          accounts: () =>
            Promise.resolve(
              new Map(
                [owner, other].map((key) => [
                  JSON.stringify(['Organization', key]),
                  { name: key === owner ? 'alpha' : 'beta', members },
                ]),
              ),
            ),
          children,
        },
        readableMany: () => Promise.resolve(new Map()),
        readAccounts: () =>
          Promise.resolve(
            new Map([
              [owner, { ...facts, teams: allowed ? [team] : [] }],
              [
                other,
                {
                  ...facts,
                  id: other,
                  teams: [{ ...team, ownerAccountId: other, incarnation: 'foreign' }],
                },
              ],
            ]),
          ),
      }),
    )
  await list(false)
  expect(children).toHaveBeenLastCalledWith([])
  await list(true)
  expect(children).toHaveBeenLastCalledWith([
    { scope: { owner: target, collection: 'Team' }, id, generation: 'v2' },
  ])
})

it('slug lookup verifies the same account and live team incarnation before reading the canonical slug', async () => {
  const current = vi.fn(() => Promise.resolve({ name: 'alpha', version: 1 }))
  const resolve = (account: typeof facts) =>
    accessAccountSlug(
      subject,
      { action: 'resolve', username: 'new-name', collection: 'Team', slug: 'alpha' },
      {
        names: nameStore(),
        permission: vi.fn(),
        readAccount: () => Promise.resolve(account),
        store: {
          binding: () => Promise.resolve({ id, generation: 'v2' }),
          current,
          receipt: vi.fn(),
          reserve: vi.fn(),
          update: vi.fn(),
          record: vi.fn(),
        },
      },
    )
  expect(await resolve({ ...facts, id: other })).toEqual({ status: 'not-found' })
  expect(await resolve({ ...facts, teams: [{ ...team, incarnation: 'v3' }] })).toEqual({
    status: 'not-found',
  })
  expect(await resolve({ ...facts, teams: [{ ...team, members: [] }] })).toEqual({
    status: 'not-found',
  })
  expect(current).not.toHaveBeenCalled()
  expect(await resolve(facts)).toMatchObject({ status: 'ok', generation: 'v2', slug: 'alpha' })
})
