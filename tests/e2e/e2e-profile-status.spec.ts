import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import '../../mocks/firebase/firebase-require-emulators.mock.ts'
import { changeUserProfile } from '../../src/bootstrap/operations/account/profile/account-user-profile.server.ts'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'

test('restricted profile status reads current Organization membership in the source write', async () => {
  const uid = randomUUID()
  const other = randomUUID()
  const organizationId = 'organization:' + randomUUID()
  const db = adminFirestore()
  const profile = db.collection('users').doc(uid)
  const roster = db.collection('accounts').doc(organizationId)
  // Unique local Emulator fixtures; no modifications to seeded or shared user records.
  await profile.create({ type: 'user', displayName: 'Profile status fixture' })
  await roster.create({ members: [other, uid], directOwners: [other], version: 1 })
  const command = {
    action: 'set-status',
    expectedSubject: uid,
    message: 'Working',
    emoji: '',
    busy: true,
    organizationId,
    expiration: 'never',
  } as const
  await expect(changeUserProfile({ subject: uid }, command)).resolves.toEqual({ status: 'ok' })
  const accepted = (await profile.get()).get('profileStatus')
  expect(accepted).toEqual({
    message: 'Working',
    emoji: '',
    busy: true,
    organizationId,
    expiresAt: null,
  })
  await roster.update({ members: [other], version: 2 })
  await expect(
    changeUserProfile({ subject: uid }, { ...command, message: 'Not a current member' }),
  ).resolves.toEqual({ status: 'forbidden' })
  expect((await profile.get()).get('profileStatus')).toEqual(accepted)
  await expect(
    changeUserProfile({ subject: uid }, { action: 'clear-status', expectedSubject: uid }),
  ).resolves.toEqual({ status: 'ok' })
  expect((await profile.get()).get('profileStatus')).toBeUndefined()
})
