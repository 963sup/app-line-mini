import { summaryDelivery } from '../../src/contexts/communication/adapters/outbound/messaging/line/messaging-conversation-summary.server.ts'
import { safeParse } from 'valibot'
import { readWikiContract } from '../../src/contexts/collaboration/contracts/repository-wiki-read-wiki.contract.ts'
import { taskContract } from '../../src/contexts/collaboration/contracts/project-task-task.contract.ts'
import { inputs } from '../../src/contexts/collaboration/contracts/gist-gists-input.schema.ts'

import { expect, it, vi } from 'vitest'
import {
  conversationMedia,
  lineArchiveDownload,
} from '../../src/contexts/communication/adapters/outbound/integrations/integrations-conversation-media.server.ts'
import {
  acceptedLineRetry,
  deliveryRetryKey,
  lineRetryKeyLifetimeMs,
  lineRetryWindowMs,
} from '../../src/infrastructure/integrations/line/messaging/delivery/line-retry-protocol.server.ts'
import { isLoopbackEmulator } from '../../src/environments/environment-emulator.config.ts'

it('communication passes its 8 MiB policy to the transport while archives supply their own limit', async () => {
  const download = vi.fn((_id: string, _limit?: number) => Promise.resolve(null))
  await conversationMedia(download, () => Promise.resolve(null)).download('media')
  await lineArchiveDownload(download)('archive', 123, 'image', 'photo')
  expect(download.mock.calls).toEqual([
    ['media', 8388608],
    ['archive', 123],
  ])
})
it('replay keeps the deployed key, expiry and one minute safety margin', () => {
  expect(deliveryRetryKey(['conversation-summary', 'D', 'E'])).toBe(
    '92b1855e-4517-4d67-85a1-29adcbe9e16a',
  )
  expect(lineRetryKeyLifetimeMs).toBe(86400000)
  expect(lineRetryWindowMs).toBe(86340000)
})
it('emulator addresses require literal loopback and an in-range port', () => {
  for (const address of ['127.0.0.1:1', '127.0.0.1:65535'])
    expect(isLoopbackEmulator(address)).toBe(true)
  for (const address of [
    'localhost:1',
    '127.0.0.1:65536',
    '127.0.0.1:0',
    '127.0.0.1:01',
    '0.0.0.0:80',
    undefined,
  ])
    expect(isLoopbackEmulator(address)).toBe(false)
})

it('resource contracts preserve spelling, distinguish ASCII ids and reject standalone dot segments', () => {
  for (const owner of ['.', '..', 'a/b', '', 'x'.repeat(129)]) {
    expect(safeParse(inputs.list, { action: 'list', owner }).success).toBe(false)
    expect(
      safeParse(taskContract.input, { action: 'complete', subject: 'u', ownerId: owner, id: 'a' })
        .success,
    ).toBe(false)
  }
  for (const owner of ['中文', 'a.b', 'x'.repeat(128)]) {
    expect(safeParse(inputs.list, { action: 'list', owner }).output).toEqual({
      action: 'list',
      owner,
    })
    expect(
      safeParse(taskContract.input, { action: 'complete', subject: 'u', ownerId: owner, id: 'a' })
        .success,
    ).toBe(owner !== '中文')
  }
})
it('wiki rejects invalid fields and converts throwing source parsers to validation failures', () => {
  const base = { subject: 'u', repositoryId: 'r' }
  expect(safeParse(readWikiContract.input, { ...base, subject: 'x'.repeat(512) }).success).toBe(
    true,
  )
  for (const subject of [' ', 'x'.repeat(513), null])
    expect(safeParse(readWikiContract.input, { ...base, subject }).success).toBe(false)
  expect(safeParse(readWikiContract.input, { ...base, slug: 'a', version: -1 }).success).toBe(false)
})

it('summary replay skips expired work and revalidates before the private push', async () => {
  const { deliverConversationSummary } = summaryDelivery(
    deliveryRetryKey,
    lineRetryWindowMs,
    acceptedLineRetry,
  )
  const client = { pushMessage: vi.fn(() => Promise.resolve()) }
  const queue = {
    pinnedLocale: vi.fn(() => Promise.resolve('en' as const)),
    pin: vi.fn(() => Promise.resolve('send' as const)),
    acceptInline: vi.fn(() => Promise.resolve(true)),
  }
  const send = (time: number, allowed: boolean) =>
    deliverConversationSummary(
      client,
      'U' + '1'.repeat(32),
      'D',
      'E',
      { topics: [{ title: 'Work', detail: 'Done', sources: ['m1'] }], covered: ['m1'] },
      queue,
      time,
      'zh-TW',
      () => Promise.resolve(allowed),
    )
  expect(await send(Date.now() - 86400000, true)).toBe(false)
  expect(queue.pin).not.toHaveBeenCalled()
  expect(await send(Date.now(), false)).toBe(false)
  expect(client.pushMessage).not.toHaveBeenCalled()
  expect(queue.acceptInline).not.toHaveBeenCalled()
  expect(await send(Date.now(), true)).toBe(true)
  expect(client.pushMessage).toHaveBeenCalledExactlyOnceWith(
    {
      to: 'U' + '1'.repeat(32),
      messages: [{ type: 'text', text: 'AI summary | Work\nDone\nSources: m1' }],
    },
    '92b1855e-4517-4d67-85a1-29adcbe9e16a',
  )
  expect(queue.acceptInline).toHaveBeenCalledTimes(1)
})
