import assert from 'node:assert/strict'
import test from 'node:test'
import { setNoticeState } from '../../../application/commands/inbox/set-notice-state.ts'
import type { NoticeState } from '../../../domain/inbox/notice-state.ts'

void test('通知狀態用例只交付指定狀態，來源拒絕時回報查無紀錄', async () => {
  const intent: NoticeState = { threadIds: ['a'.repeat(64)], field: 'saved', value: true }
  assert.deepEqual(
    await setNoticeState(intent, (input) =>
      Promise.try(() => {
        assert.deepEqual(input, intent)
        return false
      }),
    ),
    { status: 'not-found' },
  )
  assert.deepEqual(await setNoticeState(intent, () => Promise.resolve(true)), { status: 'ok' })
})

void test('批次 RPC 契約拒絕空集合與超量輸入，重複選取只保留一個 Thread ID', async () => {
  const { contract } =
    await import('../../../contracts/operations/inbox/set-notice-state.contract.ts')
  const { parse } = await import('valibot')
  const id = 'a'.repeat(64)
  const input = { subject: 'u', field: 'saved', value: false }
  for (const threadIds of [[], Array(41).fill(id), ['wrong']])
    assert.throws(() => parse(contract.input, { ...input, threadIds }))
  assert.deepEqual(parse(contract.input, { ...input, threadIds: [id, id] }), {
    ...input,
    threadIds: [id],
  })
})
