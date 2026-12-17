import { deliverConversationResponse } from '../../../application/commands/conversation/deliver-conversation-response.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  authorizedConversation,
  permitsConversationPolicy,
} from '../../../application/queries/conversation/permits-conversation-policy.ts'
import { digestDay } from '../../../domain/daily-digest/digest-window.ts'
import { transactionScopeBrand } from '../../../../../core/transaction/scope.ts'
import type { UnitOfWork } from '../../../../../core/transaction/unit-of-work.ts'
import { operateConversation } from '../../../application/commands/conversation/operate-conversation.ts'
import {
  collectConversationEvent,
  conversationWriteState,
} from '../../../domain/conversation/conversation.ts'
import type {
  Conversation,
  ConversationSummary,
} from '../../../domain/conversation/conversation.ts'
import {
  authorizedDigest,
  finishDigestContent,
  prepareDigestContent,
  publishDigestContent,
  resolveDigestContent,
  scheduleDueConversations,
} from '../../../application/commands/conversation/scheduled-digest.ts'

function scheduledConversation() {
  const slot = digestDay
  const period = { policyId: 'p', version: 1, slot }
  const record: Conversation = {
    policy: {
      id: 'p',
      bindingRevision: 'b',
      subject: 'owner',
      notice: '已授權',
      authors: ['author'],
      startedAt: 0,
      expiresAt: 3 * digestDay,
      resource: { kind: 'Repository', id: 'r' },
    },
    digest: { recipient: 'line', since: 10, nextAt: slot, notice: '每日交付' },
    digestVersion: 1,
    revision: 3,
    summary: null,
    removed: [],
    messages: [{ id: 'm', at: 10, text: '明天驗收', author: 'author' }],
  }
  const permitted = () => Promise.resolve(true)
  return { slot, period, record, permitted }
}

void test('摘要重試重驗本人與時間窗，並行完成時沿用先提交的結果', async () => {
  const { slot, period, record, permitted } = scheduledConversation()
  for (const now of [slot - 1, slot + digestDay])
    assert.equal(await authorizedDigest(record, period, now, permitted), undefined)
  const initial = await authorizedDigest(record, period, slot, permitted)
  assert.ok(initial)
  assert.equal(
    await prepareDigestContent(initial, slot, 'other', () => Promise.try(() => assert.fail())),
    undefined,
  )
  const generated = await prepareDigestContent(initial, slot, 'owner', ({ messages }) =>
    Promise.try(() => {
      assert.deepEqual(
        messages.map((m) => m.id),
        ['m'],
      )
      return [{ title: '驗收', detail: '明天驗收', sources: ['m'] }]
    }),
  )
  assert.ok(generated?.summary)
  const first: ConversationSummary = {
    ...generated.summary,
    topics: [{ title: '首次提交', detail: '明天驗收', sources: ['m'] }],
  }
  const current = await authorizedDigest(
    {
      ...record,
      digest: {
        ...initial.subscription,
        cached: {
          slot,
          revision: record.revision,
          summary: first,
        },
      },
    },
    period,
    slot,
    permitted,
  )
  assert.ok(current)
  const noWrite = () => assert.fail('禁止覆寫已提交的快取')
  assert.equal(
    finishDigestContent(current, initial, 'other', slot, generated.summary, noWrite, []),
    undefined,
  )
  assert.equal(
    finishDigestContent(current, initial, 'owner', slot, generated.summary, noWrite, [])?.summary,
    first,
  )
})

void test('訂閱換版、政策失效或推論中解除收件人綁定，禁止派送與快取', async () => {
  const { slot, period, record, permitted } = scheduledConversation()
  for (const changed of [
    { ...period, version: 0 },
    { ...period, policyId: 'previous' },
  ])
    assert.equal(await authorizedDigest(record, changed, slot, permitted), undefined)
  assert.equal(
    await authorizedDigest(record, period, slot, () => Promise.resolve(false)),
    undefined,
  )
  let linked = true
  const result = await resolveDigestContent(slot, {
    prepare: () => authorizedDigest(record, period, slot, permitted),
    subjectFor: () => Promise.resolve(linked ? 'owner' : undefined),
    provide: () => {
      linked = false
      return Promise.resolve([{ title: '驗收', detail: '明天驗收', sources: ['m'] }])
    },
    commit: (prepared, subject, content) =>
      Promise.try(() =>
        finishDigestContent(
          prepared,
          prepared,
          subject,
          slot,
          content.summary,
          () => assert.fail('收件人已解除綁定'),
          [],
        ),
      ),
  })
  assert.equal(linked, false)
  assert.equal(result, undefined)
})

void test('撤回來源後拒絕晚到的摘要，重試也不可沿用上一版的快取', async () => {
  const { slot, period, record, permitted } = scheduledConversation()
  const initial = await authorizedDigest(record, period, slot, permitted)
  assert.ok(initial)
  const cached = {
    ...record,
    digest: {
      ...initial.subscription,
      cached: {
        slot,
        revision: record.revision,
        summary: {
          topics: [{ title: '舊版', detail: '不得引用', sources: ['m'] }],
          covered: ['m'],
          range: { from: 10, until: 11 },
        },
      },
    },
  }
  const withdrawn = collectConversationEvent(cached, { kind: 'remove', id: 'm', at: slot }, slot)
  const current = await authorizedDigest(withdrawn, period, slot, permitted)
  assert.ok(current)
  const noWrite = () => assert.fail('舊摘要不得寫回')
  await assert.rejects(
    resolveDigestContent(slot, {
      prepare: () => Promise.resolve(initial),
      subjectFor: () => Promise.resolve('owner'),
      provide: () => Promise.resolve([{ title: '晚到', detail: '明天驗收', sources: ['m'] }]),
      commit: (prepared, subject, content) =>
        Promise.try(() =>
          finishDigestContent(current, prepared, subject, slot, content.summary, noWrite, []),
        ),
    }),
    /來源已變更/,
  )
  const retry = await prepareDigestContent(current, slot, 'owner', () =>
    Promise.try(() => assert.fail('撤回後已無可供推論的來源')),
  )
  assert.ok(retry)
  assert.equal(retry.summary, null)
})

void test('摘要提交按當前群組時區篩選未結項目，未設定時採 UTC', async () => {
  const slot = Date.parse('2026-12-31T16:00:00Z')
  const record: Conversation = {
    policy: {
      id: 'p',
      bindingRevision: 'b',
      subject: 'owner',
      notice: '已授權',
      authors: ['author'],
      startedAt: 0,
      expiresAt: slot + digestDay,
      resource: { kind: 'Repository', id: 'r' },
    },
    digest: { recipient: 'line', since: 0, nextAt: slot, notice: '每日交付' },
    digestVersion: 1,
    revision: 1,
    summary: null,
    removed: [],
    messages: [],
  }
  const period = { policyId: 'p', version: 1, slot }
  const prepared = await authorizedDigest(record, period, slot, () => Promise.resolve(true))
  assert.ok(prepared)
  const rows = ['2026-12-31', '2027-01-01'].map((date) => ({
    id: date,
    origin: 'message' as const,
    version: 1,
    at: slot - 1,
    sources: [date],
    item: { kind: 'event' as const, title: date, date },
  }))
  const finish = (current: NonNullable<typeof prepared>) =>
    finishDigestContent(current, prepared, 'owner', slot, null, () => {}, rows)?.outstanding
  assert.deepEqual(finish(prepared), [rows[0].item])
  const current = await authorizedDigest(
    { ...record, policy: { ...record.policy, candidateTimeZone: 'Asia/Taipei' } },
    period,
    slot,
    () => Promise.resolve(true),
  )
  assert.ok(current)
  assert.deepEqual(finish(current), [rows[1].item])
})

void test('對話查詢只接受目前政策世代、本人及可證實的有效期限', async () => {
  const { record, slot, permitted } = scheduledConversation()
  const denied = () => Promise.try(() => assert.fail('失效來源不得再查詢綁定'))
  for (const expiresAt of [slot, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(
      await permitsConversationPolicy({ ...record.policy, expiresAt }, slot, denied),
      false,
    )
  }
  assert.equal(await permitsConversationPolicy(record.policy, Number.NaN, denied), false)
  assert.equal(
    await permitsConversationPolicy({ ...record.policy, bindingRevision: '' }, slot, denied),
    false,
  )
  assert.equal(
    await permitsConversationPolicy(record.policy, slot, () =>
      Promise.resolve({ revision: 'old' }),
    ),
    false,
  )
  assert.equal(
    await permitsConversationPolicy(record.policy, slot, () => Promise.resolve({ revision: 'b' })),
    true,
  )
  assert.equal(await authorizedConversation(record, { subject: 'other' }, denied), undefined)
  assert.equal(await authorizedConversation(record, { policyId: 'old' }, denied), undefined)
  for (const expected of [{ policyId: 'p' }, { subject: 'owner' }]) {
    assert.equal(await authorizedConversation(record, expected, permitted), record)
    assert.equal(
      await authorizedConversation(record, expected, () => Promise.resolve(false)),
      undefined,
    )
    assert.equal(await authorizedConversation(undefined, expected, denied), undefined)
  }
})

void test('版本變更只清除失效快取，待確認投影不覆寫來源', () => {
  const { record, slot } = scheduledConversation()
  assert.ok(record.digest)
  const cached = { slot, revision: record.revision, summary: null }
  record.digest.cached = cached
  assert.equal(conversationWriteState(record).reviewRecipient, null)
  assert.equal(conversationWriteState(record).record.digest?.cached, cached)
  const updated: Conversation = {
    ...record,
    revision: record.revision + 1,
    messages: record.messages.map((m) => ({ ...m, review: 'pending' })),
  }
  const next = conversationWriteState(updated)
  assert.equal(next.reviewRecipient, 'owner')
  assert.equal(next.record.digest?.cached, undefined)
  assert.equal(updated.digest?.cached, cached)
})

void test('摘要推論在交易外，來源競爭或撤權禁止提交，私有問答不寫入', async () => {
  for (const scenario of ['conflict', 'revoked', 'private', 'publish']) {
    const { record, slot } = scheduledConversation()
    let active = false
    const order: Array<string> = []
    const run =
      (kind: string): UnitOfWork['run'] =>
      async (work) => {
        assert.equal(active, false)
        order.push(kind)
        active = true
        try {
          return await work({ [transactionScopeBrand]: true })
        } finally {
          active = false
        }
      }
    const unused = () => assert.fail('本用例不得觸發其他能力')
    const input = {
      groupId: 'g',
      destination: 'bot',
      resource: { kind: 'Repository', id: 'r' },
    } as const
    const result = await operateConversation(
      'owner',
      scenario === 'private'
        ? { ...input, action: 'conversation-ask', question: '驗收？' }
        : { ...input, action: 'conversation-summary' },
      {
        snapshot: run('read'),
        unit: { run: run('write') },
        store: () => ({
          read: () =>
            Promise.resolve(
              order.length > 1 && scenario === 'conflict' ? { ...record, revision: 4 } : record,
            ),
          save: (next) => {
            assert.equal(active, true)
            assert.equal(next.revision, 4)
            order.push('saved')
          },
          revoke: unused,
        }),
        recipientSubject: unused,
        managedResource: () => Promise.resolve({ status: 'ok' }),
        activeBinding: () => Promise.resolve({ revision: 'b' }),
        permitted: () => Promise.resolve(scenario !== 'revoked' || order.length === 1),
        tools: unused,
        now: () => slot,
        newId: unused,
        retry: unused,
        recompute: unused,
        provide: () => {
          assert.equal(active, false)
          order.push('provider')
          return Promise.resolve([{ title: '驗收', detail: '明天驗收', sources: ['m'] }])
        },
      },
    )
    assert.equal(
      result.status,
      scenario === 'conflict' || scenario === 'revoked' ? 'conflict' : 'ok',
    )
    assert.deepEqual(order, [
      'read',
      'provider',
      scenario === 'private' ? 'read' : 'write',
      ...(scenario === 'publish' ? ['saved'] : []),
    ])
  }
})

void test('摘要完成後重新查核私訊對象，撤銷或改綁只可查核既有投遞回執', async () => {
  const summary = { topics: [], covered: [] }
  for (const current of ['owner', 'other', undefined]) {
    let reads = 0
    const result = await deliverConversationResponse('line', {
      subjectFor: () => Promise.resolve(++reads === 1 ? 'owner' : current),
      read: (subject) => {
        assert.equal(subject, 'owner')
        return Promise.resolve(summary)
      },
      deliver: (recipient, body, actor) => {
        assert.equal(recipient, 'line')
        assert.equal(actor, current)
        assert.equal(body, current === 'owner' ? summary : undefined)
        return Promise.resolve(!!body)
      },
    })
    assert.equal(result, current === 'owner')
    assert.equal(reads, 2)
  }
})

void test('排程在同次交易記錄交付與推進，入列失敗不推進游標', async () => {
  const { record, slot } = scheduledConversation()
  const scope = { [transactionScopeBrand]: true } as const
  const unit: UnitOfWork = { run: (work) => work(scope) }
  const order: Array<string> = []
  const run = (fail: boolean) =>
    scheduleDueConversations({
      clock: () => slot,
      due: () =>
        Promise.resolve(order.includes('advance') ? [] : [{ groupId: 'g', destination: 'bot' }]),
      unit,
      store: (attempt) => {
        assert.equal(attempt, scope)
        return {
          read: () => Promise.resolve(record),
          remove: () => assert.fail(),
          advanceDigest: (at) => {
            assert.equal(at, slot + digestDay)
            order.push('advance')
          },
        }
      },
      permitted: () => Promise.resolve(true),
      enqueue: (attempt, job, subject) => {
        assert.equal(attempt, scope)
        assert.equal(subject, 'owner')
        assert.equal(job.slot, slot)
        order.push('enqueue')
        return fail ? Promise.reject(new Error('failed')) : Promise.resolve()
      },
    })
  await assert.rejects(run(true), /failed/)
  assert.deepEqual(order, ['enqueue'])
  assert.equal(await run(false), 1)
  assert.deepEqual(order, ['enqueue', 'enqueue', 'advance'])
})

void test('交付快照撤權後不讀工具、不寫快取、不組訊息', async () => {
  const { record, slot, period } = scheduledConversation()
  const run: UnitOfWork['run'] = (work) => work({ [transactionScopeBrand]: true })
  const unused = () => assert.fail('已撤權')
  let permitted = true
  const result = await publishDigestContent(
    { ...period, destination: 'bot', groupId: 'g' },
    {
      clock: () => slot,
      snapshot: run,
      unit: { run },
      store: () => ({ read: () => Promise.resolve(record), cacheDigest: unused }),
      permitted: () => Promise.resolve(permitted),
      subjectFor: () => Promise.resolve('owner'),
      provide: () => {
        permitted = false
        return Promise.resolve([{ title: '驗收', detail: '明天驗收', sources: ['m'] }])
      },
      tools: unused,
      render: unused,
    },
  )
  assert.equal(permitted, false)
  assert.equal(result, undefined)
})
