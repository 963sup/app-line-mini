import { expect, it, vi } from 'vitest'
import { resolveUsername } from '../../src/contexts/governance/organization/application/queries/username/read-username.ts'
import { setFollow } from '../../src/contexts/engagement/social/application/commands/follow/set-follow.ts'

it('organization alias filters may deny a member but cannot admit an outsider', async () => {
  const store = {
    binding: () => Promise.resolve({ kind: 'Organization' as const, id: 'organization:a' }),
    account: () =>
      Promise.resolve({
        current: { name: 'acme', version: 1 },
        ownership: { members: ['member'], directOwners: ['member'] },
      }),
    receipt: vi.fn(),
    reserve: vi.fn(),
    update: vi.fn(),
    record: vi.fn(),
  }
  expect((await resolveUsername('member', 'acme', store)).status).toBe('current')
  expect((await resolveUsername('outsider', 'acme', store, undefined, () => true)).status).toBe(
    'not-found',
  )
  expect((await resolveUsername('member', 'acme', store, undefined, () => false)).status).toBe(
    'not-found',
  )
})

it('follow requires a viewer and honors a narrower consumer veto before writing', async () => {
  const write = vi.fn(() => Promise.resolve(true))
  expect(await setFollow(' ', 'v', true, true, write)).toEqual({ status: 'forbidden' })
  expect(await setFollow('u', 'v', true, () => false, write)).toEqual({ status: 'forbidden' })
  expect(write).not.toHaveBeenCalled()
  expect(await setFollow('u', 'v', true, undefined, write)).toEqual({ status: 'ok' })
  expect(write).toHaveBeenCalledExactlyOnceWith('v', true)
})
