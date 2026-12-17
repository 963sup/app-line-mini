import test from 'node:test'
import assert from 'node:assert/strict'
import {
  authorizeAccountRead as canReadAccount,
  canReadPublicProfile,
} from '../../../../../bootstrap/operations/iam/account-access.server.ts'
import { readPublicProfile } from '../../../application/queries/profile/read-public-profile.ts'

void test('登入者可讀其他人的公開摘要，私人帳號摘要仍限本人', async () => {
  assert.equal(canReadPublicProfile(''), false)
  assert.ok(canReadPublicProfile('a'))
  assert.equal(canReadAccount('a', 'b'), false)
  assert.deepEqual(
    await readPublicProfile(false, 'b', undefined, () => {
      return Promise.reject(new Error('未授權不得查詢'))
    }),
    { status: 'forbidden' },
  )
})
