import { canReplyPrivately } from '../../src/contexts/communication/application/channel-personal.command.ts'
import { expect, it, vi } from 'vitest'
import { operateConversation } from '../../src/contexts/communication/application/channel-operate-conversation.command.ts'
import type { Conversation } from '../../src/contexts/communication/domain/channel-conversation.aggregate.ts'
import { transactionScopeBrand } from '../../src/core/transaction/transaction-scope.core.ts'
import type { TransactionScope } from '../../src/core/transaction/transaction-scope.core.ts'

const resource = { kind: 'Repository', id: 'repo' } as const
const question = 'schedule'
const message = { id: 'event', at: 11, text: question }
const payload = JSON.stringify({ previous: [], messages: [message], question }).length

function fixture(semantic: boolean, questionLimit?: number, calls = 0) {
  let live: Conversation = {
    policy: {
      id: 'policy',
      subject: 'manager',
      resource,
      bindingRevision: 'binding',
      startedAt: 10,
      expiresAt: 100,
      authors: ['manager'],
      notice: 'notice',
      semantic,
      questionLimit,
    },
    revision: 2,
    evidenceSequence: 1,
    messages: [message],
    summary: null,
    ...(calls && { questionCalls: calls, questionCharacters: 7 }),
  }
  let active: TransactionScope | undefined
  let staged: Conversation | undefined
  const scope = (): TransactionScope => ({ [transactionScopeBrand]: true })
  const controls = { authorized: true, abort: false }
  const provide = vi.fn(() => {
    expect(active).toBeUndefined()
    return Promise.resolve([])
  })
  const embed = vi.fn(() => {
    expect(active).toBeUndefined()
    return Promise.resolve([[1]])
  })
  const ports: Parameters<typeof operateConversation>[2] = {
    snapshot: (read) => read(scope()),
    unit: {
      async run(work) {
        active = scope()
        try {
          const result = await work(active)
          if (controls.abort) throw Error('aborted')
          if (staged) live = staged
          return result
        } finally {
          staged = undefined
          active = undefined
        }
      },
    },
    store: (tx) => ({
      read: () => Promise.resolve(live),
      save(record) {
        expect(tx).toBe(active)
        staged = record
      },
      revoke: vi.fn(),
      evidence: {
        similarityFor: () => () => 1,
        page: () => Promise.resolve([{ ...message, version: 1, position: 1 }]),
        load: () => Promise.resolve([]),
        put: vi.fn(),
      },
    }),
    permitted: (tx) => {
      if (active) expect(tx).toBe(active)
      return Promise.resolve(controls.authorized)
    },
    managedResource: () => Promise.resolve({ status: 'ok' }),
    activeBinding: () => Promise.resolve({ revision: 'binding' }),
    semantic: { embed, nearest: () => Promise.resolve([]) },
    provide,
    recipientSubject: vi.fn(),
    tools: vi.fn(),
    now: () => 20,
    newId: vi.fn(),
    retry: vi.fn(),
    recompute: vi.fn(),
  }
  return {
    ask: () =>
      operateConversation(
        'manager',
        {
          action: 'conversation-ask',
          destination: 'line',
          groupId: 'group',
          resource,
          question,
        },
        ports,
      ),
    read: () => live,
    replace: (record: Conversation) => {
      live = record
    },
    embed,
    provide,
    controls,
  }
}

it.each([false, true])(
  'charges the last default attempt exactly once, semantic=%s',
  async (semantic) => {
    const f = fixture(semantic, undefined, 99)
    await expect(f.ask()).resolves.toMatchObject({ status: 'ok' })
    expect(f.read()).toMatchObject({
      revision: 2,
      questionCalls: 100,
      questionCharacters: 7 + payload + (semantic ? question.length : 0),
    })
    const last = f.read()
    await expect(f.ask()).rejects.toThrow('問答額度或授權已失效')
    expect(f.read()).toEqual(last)
    expect(f.embed).toHaveBeenCalledTimes(Number(semantic))
    expect(f.provide).toHaveBeenCalledTimes(1)
  },
)

it.each(['zero', 'abort'])('never calls a provider after %s quota commitment', async (mode) => {
  const f = fixture(true, mode === 'zero' ? 0 : 1)
  f.controls.abort = mode === 'abort'
  const original = f.read()
  await expect(f.ask()).rejects.toThrow(f.controls.abort ? 'aborted' : '問答額度或授權已失效')
  expect(f.read()).toEqual(original)
  expect(f.provide).not.toHaveBeenCalled()
  expect(f.embed).not.toHaveBeenCalled()
})

it('retains a single debit for lexical fallback and provider failure', async () => {
  const f = fixture(true, 1)
  f.embed.mockRejectedValueOnce(Error('offline'))
  f.provide.mockRejectedValueOnce(Error('generation'))
  await expect(f.ask()).rejects.toThrow('generation')
  expect(f.read()).toMatchObject({
    questionCalls: 1,
    questionCharacters: question.length + payload,
  })
  await expect(f.ask()).rejects.toThrow('問答額度或授權已失效')
  expect(f.embed).toHaveBeenCalledTimes(1)
  expect(f.provide).toHaveBeenCalledTimes(1)
})

it.each(['revision', 'policy', 'actor', 'revocation'])(
  'rechecks %s before generation',
  async (change) => {
    const f = fixture(true, 1)
    f.embed.mockImplementationOnce(() => {
      const current = f.read()
      const { policy } = current
      if (change === 'revision') f.replace({ ...current, revision: current.revision + 1 })
      if (change === 'policy') f.replace({ ...current, policy: { ...policy, id: 'replacement' } })
      if (change === 'actor') f.replace({ ...current, policy: { ...policy, subject: 'other' } })
      if (change === 'revocation') f.controls.authorized = false
      return Promise.resolve([[1]])
    })
    await expect(f.ask()).rejects.toThrow('問答授權已失效')
    expect(f.provide).not.toHaveBeenCalled()
    expect(f.read()).toMatchObject({ questionCalls: 1, questionCharacters: question.length })
  },
)

it('rechecks every private reply source against current ownership, binding and note versions', async () => {
  const live = fixture(false).read()
  const choice = { groupId: 'a', name: 'A', resourceId: resource.id, policyId: 'policy' }
  const pinned = { ...choice, groupId: 'b', revision: 2, noteRevision: 0 }
  const allowed = (second: Conversation | undefined, active = true) =>
    canReplyPrivately(
      'manager',
      [choice, pinned],
      (id) => Promise.resolve(id === 'a' ? live : second),
      (id) => Promise.resolve(id === 'a' || active),
    )
  expect(await allowed(live)).toBe(true)
  expect(await allowed(undefined)).toBe(false)
  expect(await allowed(live, false)).toBe(false)
  expect(await allowed({ ...live, policy: { ...live.policy, subject: 'other' } })).toBe(false)
  expect(await allowed({ ...live, policy: { ...live.policy, id: 'replacement' } })).toBe(false)
  expect(await allowed({ ...live, revision: 3 })).toBe(false)
  expect(await allowed({ ...live, noteRevision: 1 })).toBe(false)
})
