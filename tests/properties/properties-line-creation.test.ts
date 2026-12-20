import { expect, it, vi } from 'vitest'
import { privateCreation } from '../../src/contexts/communication/application/channel-private-creation.command.ts'
import {
  creationInput,
  creationReply,
} from '../../src/contexts/communication/adapters/inbound/line/line-private-creation.adapter.ts'
import type {
  CreationInput,
  CreationSession,
} from '../../src/contexts/communication/domain/channel-conversation-creation.policy.ts'

function setup(count = 1) {
  let session: CreationSession | undefined
  let now = 1000000
  let sequence = 0
  const owners = Array.from({ length: count }, (_, i) => ({
    id: String(i),
    label: '帳戶' + i,
    version: 1,
  }))
  const create = vi.fn<Parameters<typeof privateCreation>[1]['create']>().mockResolvedValue('成功')
  const send = (input: CreationInput) =>
    privateCreation(
      { input, bot: 'b', subject: 's', user: 'u', time: now, event: 'event' + ++sequence },
      {
        now: () => now,
        uuid: () => 'request' + sequence,
        read: () => Promise.resolve(session),
        owners: () => Promise.resolve([...owners]),
        linked: () => Promise.resolve(true),
        create,
        change: (decide) => {
          const decision = decide(session)
          if (decision.save) session = decision.save
          return Promise.resolve(decision)
        },
      },
    )
  function confirm() {
    if (!session) throw Error()
    const reply = creationReply(session)
    if (reply.type !== 'flex') throw Error()
    const button = reply.contents.body.contents.find((item) => item.type === 'button')
    if (button?.type !== 'button') throw Error()
    const input = creationInput({ type: 'postback', postback: button.action }, new Set())
    if (input?.action !== 'confirm') throw Error()
    return input
  }
  return {
    send,
    owners,
    create,
    confirm,
    tick: (ms: number) => {
      now += ms
    },
    start: (name = 'A') => send({ action: 'start', kind: 'project', name }),
  }
}
it('pages eligible owners and accepts only the final revision once', async () => {
  const f = setup(7)
  await f.start('')
  await f.send({ action: 'next' })
  await f.send({ action: 'choose', index: 6 })
  await f.send({ action: 'name', name: 'A' })
  const old = f.confirm()
  await f.send({ action: 'edit' })
  await f.send({ action: 'name', name: 'B' })
  await f.send(old)
  expect(f.create).not.toHaveBeenCalled()
  const current = f.confirm()
  await Promise.all([f.send(current), f.send(current)])
  expect(await f.send(current)).toBe('成功')
  expect(f.create).toHaveBeenCalledExactlyOnceWith('project', f.owners[6], 'B', 'request1')
})
it.each(['expired', 'revoked', 'replaced', 'cancelled'])(
  'rejects %s confirmations',
  async (reason) => {
    const f = setup()
    await f.start()
    const input = f.confirm()
    if (reason === 'expired') f.tick(600000)
    if (reason === 'revoked') f.owners.pop()
    if (reason === 'replaced') await f.start('B')
    if (reason === 'cancelled') await f.send({ action: 'cancel' })
    await f.send(input)
    expect(f.create).not.toHaveBeenCalled()
  },
)
it('reuses the source request after a lost response and checks eligibility again', async () => {
  const f = setup()
  f.create.mockRejectedValueOnce(Error())
  await f.start()
  const input = f.confirm()
  await f.send(input)
  await f.send(input)
  f.tick(30000)
  const owner = f.owners.pop()
  await f.send(input)
  expect(f.create).toHaveBeenCalledTimes(1)
  if (owner) f.owners.push(owner)
  expect(await f.send(input)).toBe('成功')
  expect(f.create.mock.calls[1]).toEqual(f.create.mock.calls[0])
})
