import assert from 'node:assert/strict'
import test from 'node:test'
import { lineShareUrl } from '../../src/infrastructure/integrations/line/mini-app/sharing.ts'
import { sendToChat, shareText } from '../../src/infrastructure/integrations/line/index.ts'

void test('report sharing only when the picker confirms success', async () => {
  assert.equal(await shareText({ isApiAvailable: () => false }, '測試'), 'unavailable')
  const picker = (result) => ({
    isApiAvailable: () => true,
    shareTargetPicker: () => Promise.resolve(result),
  })
  assert.equal(await shareText(picker(undefined), '測試'), 'unconfirmed')
  assert.equal(await shareText(picker({ status: 'success' }), '測試'), 'sent')
})

void test('聊天室送訊依 scope 與聊天環境判斷，保留非權限錯誤', async () => {
  const messages = [{ type: 'text', text: '測試' }]
  const sdk = {
    isInClient: () => true,
    isLoggedIn: () => true,
    getContext: () => ({ type: 'utou' }),
    permission: { query: () => Promise.resolve({ state: 'granted' }) },
    sendMessages: (sent) => Promise.try(() => assert.deepEqual(sent, messages)),
  }
  assert.equal(await sendToChat(sdk, messages), 'sent')
  for (const change of [
    { getContext: () => ({ type: 'external' }) },
    { permission: { query: () => Promise.resolve({ state: 'prompt' }) } },
  ]) {
    assert.equal(
      await sendToChat({ ...sdk, ...change, sendMessages: assert.fail }, messages),
      'unavailable',
    )
  }
  const failure = new Error('transport')
  await assert.rejects(
    sendToChat(
      {
        ...sdk,
        sendMessages: () => Promise.reject(failure),
      },
      messages,
    ),
    failure,
  )
})

void test('LINE composer receives a single encoded message and picker failure does not resend', async () => {
  const text = 'https://miniapp.line.me/example/acme/teams/dev_ops'
  const message = '開發 & #1 + ' + text
  const url = new URL(lineShareUrl(message))
  assert.equal(url.origin + url.pathname, 'https://line.me/R/share')
  assert.deepEqual([...url.searchParams], [['text', message]])
  assert.equal(url.hash, '')
  const calls = []
  const error = Error('unknown')
  await assert.rejects(
    shareText(
      {
        isApiAvailable: () => true,
        shareTargetPicker: (payload) => {
          calls.push(payload)
          return Promise.reject(error)
        },
      },
      text,
    ),
    error,
  )
  assert.deepEqual(calls, [[{ type: 'text', text }]])
})

void test('a LINE worker must recheck the lease after pin commits, before starting the request', async () => {
  const { createLineDeliveryProcessor } =
    await import('../../src/adapters/out/messaging/line-delivery.server.ts')
  for (const sendBefore of [30, Number.NaN, Number.POSITIVE_INFINITY]) {
    let now = 1
    const processDelivery = createLineDeliveryProcessor(assert.fail, assert.fail)
    const outbox = {
      claim: () =>
        Promise.resolve({ key: 'k', attempts: 1, previouslySent: false, sendBefore, delivery: {} }),
      pin: () => {
        now = 30
        return Promise.resolve('send')
      },
      settle: assert.fail,
    }
    assert.equal(await processDelivery(outbox, {}, () => now), true)
  }
})

void test('LINE 群組問答只接受完整指令，群組回覆不帶私訊內容', async () => {
  const { conversationCommand } = await import('../../src/adapters/in/line/group-command.ts')
  for (const text of ['簽到', '群組摘要額外文字', '問答：  ', '問答：' + 'a'.repeat(301)])
    assert.equal(conversationCommand(text), undefined)
  for (const text of ['問答： 私人問題', '問答:私人問題']) {
    const command = conversationCommand(text)
    assert.equal(command.question, '私人問題')
    assert.equal(command.acknowledgement(true), '回答已私訊。')
    assert.equal(command.acknowledgement(false), '無可提供的回答。')
  }
  const summary = conversationCommand('群組摘要')
  assert.equal(summary.question, undefined)
  assert.equal(summary.acknowledgement(true), '摘要已私訊。')
  assert.equal(summary.acknowledgement(false), '目前無法提供群組摘要。')
})
