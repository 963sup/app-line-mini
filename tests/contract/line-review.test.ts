import test from 'node:test'
import assert from 'node:assert/strict'
import { mockIdentities } from '../../mocks/config/mock-values.ts'
import { reviewEvent, startReviewTrial } from '../support/line-review.ts'

void test('LINE 私訊送件、人工駁回、重送與核准只通知對方一次', async (t) => {
  const trial = await startReviewTrial()
  t.after(trial.close)
  const { webhook, pushes, read } = trial
  const request = reviewEvent('owner')
  const invalid = request.clone()
  invalid.headers.delete('x-line-signature')
  assert.equal((await webhook(invalid)).status, 403)
  await webhook(reviewEvent('reviewer'))
  await webhook(reviewEvent('owner', undefined, 'group'))
  assert.equal(read(), null)
  assert.equal(pushes.length, 0)
  const replay = request.clone()
  await webhook(request)
  await webhook(reviewEvent('owner'))
  assert.equal(read()?.status, 'pending')
  assert.equal(pushes.length, 1)
  assert.equal(pushes[0].to, mockIdentities[0].subject)
  function buttons(index: number) {
    const items = pushes[index].message.quickReply?.items ?? []
    assert.deepEqual(
      items.map((item) => item.action?.label),
      ['YES', 'NO'],
    )
    return items.map(({ action }) => {
      assert.ok(action?.type === 'postback' && action.data)
      return action.data
    })
  }
  const [yes, no] = buttons(0)
  await webhook(reviewEvent('owner', yes))
  await webhook(reviewEvent('reviewer', yes, 'room'))
  await webhook(reviewEvent('reviewer', 'YES'))
  assert.equal(read()?.status, 'pending')
  const reject = reviewEvent('reviewer', no)
  await webhook(reject.clone())
  await webhook(reject)
  await webhook(replay)
  assert.equal(read()?.status, 'rejected')
  assert.equal(pushes.length, 2)
  assert.equal(pushes[1].to, mockIdentities[1].subject)
  assert.match(pushes[1].message.text, /企業名稱與登記資料不符/)
  await webhook(reviewEvent('owner'))
  const [approve, deny] = buttons(2)
  assert.notEqual(approve, yes)
  await webhook(reviewEvent('reviewer', yes))
  assert.equal(read()?.status, 'pending')
  await webhook(reviewEvent('reviewer', approve))
  await webhook(reviewEvent('reviewer', deny))
  assert.equal(read()?.status, 'approved')
  assert.equal(pushes.length, 4)
  assert.equal(pushes[3].to, mockIdentities[1].subject)
  assert.match(pushes[3].message.text, /核對通過/)
})
void test('同案 YES 與 NO 競爭僅一個終態和一次結果推播', async (t) => {
  const trial = await startReviewTrial()
  t.after(trial.close)
  await trial.webhook(reviewEvent('owner'))
  const items = trial.pushes[0].message.quickReply!.items!
  await Promise.all(
    items.map(({ action }) => {
      assert.ok(action?.type === 'postback' && action.data)
      return trial.webhook(reviewEvent('reviewer', action.data))
    }),
  )
  assert.equal(trial.pushes.length, 2)
  const status = trial.read()?.status
  assert.ok(status === 'approved' || status === 'rejected')
  assert.match(trial.pushes[1].message.text, status === 'approved' ? /核對通過/ : /未通過/)
})
