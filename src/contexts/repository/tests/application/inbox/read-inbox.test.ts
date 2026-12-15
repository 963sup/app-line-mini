import test from 'node:test'
import assert from 'node:assert/strict'
import { readInbox } from '../../../application/queries/inbox/read-inbox.ts'
import { parseSetNoticeStateInput } from '../../../contracts/operations/inbox/set-notice-state.input.ts'

void test('收件匣無事件時為空；狀態變更需指定 Thread ID', async () => {
  assert.deepEqual(await readInbox(() => Promise.resolve({ notices: [], nextCursor: null })), {
    status: 'ok',
    notices: [],
    nextCursor: null,
  })
  assert.throws(() =>
    parseSetNoticeStateInput({
      subject: 'a',
      issueId: 'i',
      field: 'read',
      value: true,
      version: 1,
    }),
  )
})
