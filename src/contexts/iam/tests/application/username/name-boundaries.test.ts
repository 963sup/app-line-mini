import assert from 'node:assert/strict'
import test from 'node:test'
import { transactionScopeBrand } from '../../../../../core/transaction/scope.ts'
import type { UnitOfWork } from '../../../../../core/transaction/unit-of-work.ts'
import { claimUsername } from '../../../application/commands/username/change-username.ts'
import { lookupManagedUsername } from '../../../application/queries/username/read-username.ts'
import { operateAccountSlug } from '../../../application/commands/username/slug.ts'

const unexpected = () => assert.fail('unexpected source access')

void test('無效帳戶識別不啟動讀寫，名稱設定讀取會捨棄目標的額外欄位', async () => {
  const target = { kind: 'User' as const, id: '../' }
  const command = {
    subject: 'a',
    target,
    username: 'alice',
    requestId: 'request',
    expectedVersion: 0,
  }
  assert.deepEqual(await claimUsername('a', command, { run: unexpected }, unexpected), {
    status: 'invalid',
  })
  assert.deepEqual(await lookupManagedUsername('a', target, unexpected, unexpected), {
    status: 'not-found',
  })
  const lookup = { kind: 'User' as const, id: 'a', owner: true }
  const result = await lookupManagedUsername(
    'a',
    lookup,
    (read) => read({ [transactionScopeBrand]: true }),
    () => ({
      account: (account) => {
        assert.deepEqual(account, { kind: 'User', id: 'a' })
        return Promise.resolve({ current: { name: null, version: 0 } })
      },
      binding: unexpected,
      receipt: unexpected,
      reserve: unexpected,
      update: unexpected,
      record: unexpected,
    }),
  )
  assert.deepEqual(result, { status: 'unassigned', version: 0 })
})

void test('Slug 拒絕失配主體，查閱及解析使用唯讀快照，異動重試重綁來源', async () => {
  const calls: Array<string> = []
  const snapshot: UnitOfWork['run'] = (read) => {
    calls.push('snapshot')
    return read({ [transactionScopeBrand]: true })
  }
  const work: UnitOfWork = {
    run: async (callback) => {
      calls.push('transaction')
      await callback({ [transactionScopeBrand]: true })
      return callback({ [transactionScopeBrand]: true })
    },
  }
  const scopes = new Set<unknown>()
  const ports = {
    snapshot,
    work,
    sources(scope: unknown) {
      assert.equal(scopes.has(scope), false)
      scopes.add(scope)
      return {
        names: {
          account: unexpected,
          binding: unexpected,
          receipt: unexpected,
          reserve: unexpected,
          update: unexpected,
          record: unexpected,
        },
        store: {
          binding: () => Promise.resolve(null),
          current: unexpected,
          receipt: unexpected,
          reserve: unexpected,
          update: unexpected,
          record: unexpected,
        },
        readAccount: () => Promise.resolve(undefined),
        permission: unexpected,
      }
    },
  }
  const id = 'a213bb41-1111-1111-1111-111111111111'
  const read = {
    subject: 'a',
    collection: 'Enterprise' as const,
    action: 'read' as const,
    id,
    ownerId: 'enterprise:' + id,
  }
  assert.deepEqual(await operateAccountSlug('other', read, ports), { status: 'forbidden' })
  assert.deepEqual(calls, [])
  assert.equal((await operateAccountSlug('a', read, ports)).status, 'not-found')
  assert.equal(
    (
      await operateAccountSlug(
        'a',
        {
          subject: 'a',
          collection: 'Enterprise',
          action: 'resolve',
          username: 'tenant',
          slug: 'demo',
        },
        ports,
      )
    ).status,
    'not-found',
  )
  assert.equal(
    (
      await operateAccountSlug(
        'a',
        {
          ...read,
          action: 'change',
          generation: 'g',
          slug: 'demo',
          requestId: 'r',
          expectedVersion: 0,
        },
        ports,
      )
    ).status,
    'not-found',
  )
  assert.deepEqual(calls, ['snapshot', 'snapshot', 'transaction'])
  assert.equal(scopes.size, 4)
})
