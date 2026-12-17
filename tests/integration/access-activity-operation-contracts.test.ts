import { contract as eligible } from '../../src/contexts/repository/contracts/operations/activity/list-eligible.contract.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as v from 'valibot'
import { contract as invitation } from '../../src/contexts/iam/contracts/operations/invitation/manage-invitation.contract.ts'
import { contract as membership } from '../../src/contexts/iam/contracts/operations/membership/change-owner-eligibility.contract.ts'
import { contract as access } from '../../src/contexts/repository/contracts/operations/access/manage-access.contract.ts'
import { contract as ownActive } from '../../src/contexts/repository/contracts/operations/activity/read-own-active.contract.ts'
import { contract as activity } from '../../src/contexts/repository/contracts/operations/activity/repository-activity.contract.ts'

void test('source contracts distinguish access and activity commands', () => {
  const uuid = '11111111-1111-4111-8111-111111111111'
  const ownerId = 'organization:' + uuid
  assert.equal(
    v.safeParse(invitation.actions.previewLink.input, {
      action: 'preview-link',
      token: 'a'.repeat(64),
    }).success,
    true,
  )
  assert.equal(
    v.safeParse(invitation.actions.redeemLink.input, {
      action: 'preview-link',
      token: 'a'.repeat(64),
    }).success,
    false,
  )
  assert.equal(
    membership.compatibilityAliases.revokeOwner.targetOperationId,
    'account.owner.remove',
  )
  assert.equal(
    v.safeParse(membership.actions['add-member'].input, {
      accountId: ownerId,
      expectedVersion: 1,
      action: 'revoke-owner',
      userId: 'user',
    }).success,
    false,
  )
  assert.equal(
    v.safeParse(access.actions['set-role'].input, {
      action: 'set-role',
      ownerId,
      repositoryId: uuid,
      uid: 'user',
      version: 1,
      role: 'invalid',
    }).success,
    false,
  )
  assert.equal(
    v.safeParse(activity.actions.checkIn.input, {
      action: 'check-in',
      ownerId,
      repositoryId: uuid,
      requestId: uuid,
    }).success,
    true,
  )
  for (const candidate of [
    'line-' + uuid,
    uuid,
    'enterprise:' + uuid,
    'organization:invalid',
    'a/b',
    ' ',
  ]) {
    for (const action of ['list', 'participation', 'check-in', 'check-out'] as const) {
      assert.equal(
        v.safeParse(activity.input, {
          ownerId: candidate,
          repositoryId: uuid,
          action,
          requestId: uuid,
          sessionId: 'a'.repeat(64),
        }).success,
        candidate === 'line-' + uuid || candidate === uuid,
      )
    }
  }
  assert.equal(
    v.safeParse(activity.actions.checkOut.input, {
      action: 'check-out',
      ownerId,
      repositoryId: uuid,
      requestId: uuid,
    }).success,
    false,
  )
})

void test('本人有效場次契約不接受任意主體或作用域', () => {
  assert.equal(v.safeParse(ownActive.input, {}).success, true)
  for (const input of [{ subject: 'other' }, { ownerId: 'other' }, { repositoryId: 'other' }]) {
    assert.equal(v.safeParse(ownActive.input, input).success, false)
  }
  assert.deepEqual(v.parse(ownActive.output, { status: 'unavailable' }), { status: 'unavailable' })
  assert.equal(v.safeParse(ownActive.output, { status: 'ok' }).success, false)
})

void test('本人候選契約只接受空輸入及最小授權結果', () => {
  assert.equal(v.safeParse(eligible.input, {}).success, true)
  for (const input of [{ subject: 'other' }, { ownerId: 'other' }, { repositoryId: 'other' }])
    assert.equal(v.safeParse(eligible.input, input).success, false)
  assert.deepEqual(v.parse(eligible.output, { status: 'ok', repositories: [] }), {
    status: 'ok',
    repositories: [],
  })
  assert.equal(v.safeParse(eligible.output, { status: 'ok' }).success, false)
})
