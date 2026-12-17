import { registerVerifiedLineIdentity } from '../../../application/commands/identity/register-line.ts'
import {
  activePrivateDestination,
  ownsLineBinding,
  privatePreferenceChange,
} from '../../../domain/identity/line-binding.ts'
import { transactionScopeBrand } from '../../../../../core/transaction/scope.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { stageProfileRemoval } from '../../../application/commands/identity/delete-firebase-identity.ts'
import { changeUserProfile } from '../../../application/commands/profile/change-user-profile.ts'
import { decideProfileStatus, visibleProfileStatus } from '../../../domain/profile/status.ts'

void test('組織狀態沿用有效期限，作者或觀看者離開即隱藏，失效後不可用 keep 延長', () => {
  const command = {
    action: 'set-status' as const,
    expectedSubject: 'a',
    expiration: 'keep' as const,
    organizationId: 'o',
    message: 'hello',
    emoji: '',
    busy: false,
  }
  const previous = { message: 'old', organizationId: 'o', emoji: '', busy: false, expiresAt: 20 }
  const organization = { kind: 'Organization', members: ['a', 'b'] }
  assert.equal(decideProfileStatus('a', command, previous, undefined, 19).status, 'forbidden')
  assert.equal(decideProfileStatus('a', command, previous, organization, 20).status, 'conflict')
  const result = decideProfileStatus('a', command, previous, organization, 19)
  assert.equal(result.status, 'ok')
  assert.equal(result.value.expiresAt, 20)
  assert.equal(visibleProfileStatus(result.value, 'a', 'b', ['a', 'b']), result.value)
  assert.equal(visibleProfileStatus(result.value, 'a', 'b', ['a']), undefined)
  assert.equal(visibleProfileStatus(result.value, 'a', 'b', ['b']), undefined)
  assert.equal(visibleProfileStatus(result.value, 'a', 'a', []), result.value)
})

void test('更換身分後不執行先前使用者的狀態指令', async () => {
  const unexpected = () => Promise.reject(new Error('unexpected persistence'))
  const result = await changeUserProfile(
    'b',
    { action: 'clear-status', expectedSubject: 'a' },
    { rename: unexpected, locale: unexpected, remove: unexpected, status: unexpected },
  )
  assert.deepEqual(result, { status: 'forbidden' })
})

void test('刪除準備失敗時無寫入，成功才依次清理並登記 Auth 工作', async () => {
  const events: Array<string> = []
  const ports = {
    profile: () => Promise.resolve({ bindingId: 'b' }),
    hasMembership: () => Promise.resolve(false),
    hasOwnedProjects: () => Promise.resolve(false),
    hasOwnedRepositories: () => Promise.resolve(false),
    prepareRemoval: (id?: string) =>
      Promise.resolve(() => {
        assert.equal(id, 'b')
        events.push('profile')
      }),
    prepareRepositoryAccountRemoval: () =>
      Promise.resolve({
        apply: () => {
          events.push('repo')
        },
      }),
    prepareThreadRemoval: () =>
      Promise.resolve(() => {
        events.push('threads')
      }),
    enqueueDeletion: () => {
      events.push('auth')
    },
  }
  assert.equal(
    await stageProfileRemoval({
      ...ports,
      prepareRepositoryAccountRemoval: () => Promise.resolve(undefined),
    }),
    false,
  )
  await assert.rejects(
    stageProfileRemoval({
      ...ports,
      prepareThreadRemoval: () => Promise.reject(new Error('failure')),
    }),
    /failure/,
  )
  assert.deepEqual(events, [])
  assert.ok(await stageProfileRemoval(ports))
  assert.deepEqual(events, ['profile', 'repo', 'threads', 'auth'])
})

void test('私訊偏好只接受更新的證據或完全相同的重送，撤回後舊事件不得復權', () => {
  const prior = { to: 'u', destination: 'bot', observedAt: 10, enabled: false }
  assert.equal(privatePreferenceChange(prior, prior), 'replay')
  assert.equal(privatePreferenceChange(prior, { ...prior, enabled: true }), 'reject')
  assert.equal(privatePreferenceChange(prior, { ...prior, observedAt: 9, enabled: true }), 'reject')
  assert.equal(
    privatePreferenceChange(prior, { ...prior, observedAt: 11, enabled: true }),
    'record',
  )
  assert.equal(activePrivateDestination(prior), undefined)
  assert.equal(activePrivateDestination({ ...prior, enabled: true, observedAt: -1 }), undefined)
  assert.equal(ownsLineBinding('u', 'u', { state: 'registered', uid: 'other' }), false)
})

void test('LINE 註冊重試沿用候選 UID，推薦只接受使用者，外部 Auth 僅在提交後執行一次', async () => {
  const candidates: Array<string> = []
  const events: Array<string> = []
  const uid = await registerVerifiedLineIdentity(
    { referredBy: 'org' },
    {
      work: {
        run: async (callback) => {
          await callback({ [transactionScopeBrand]: true })
          const result = await callback({ [transactionScopeBrand]: true })
          events.push('commit')
          return result
        },
      },
      enrollment: () => ({
        identity: () => Promise.resolve({ state: 'unregistered' as const }),
        referrer: (id) => Promise.resolve({ id, type: 'organization' }),
        create: (candidate, _displayName, referredBy) => {
          assert.equal(referredBy, undefined)
          candidates.push(candidate)
        },
      }),
      ensureUser: (id) => {
        events.push(id)
        return Promise.resolve()
      },
    },
  )
  assert.deepEqual(candidates, [uid, uid])
  assert.deepEqual(events, ['commit', uid])
})
