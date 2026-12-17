import { firestoreUnitOfWork } from '../../src/infrastructure/index.server.ts'
import { operateDigestSubscription } from '../../src/bootstrap/operations/content/digest-subscription.server.ts'
import { contract as digestContract } from '../../src/contexts/repository/contracts/operations/digest-subscription/digest-subscription.contract.ts'
import { lineIdentity } from '../../src/bootstrap/operations/account/line-identity.server.ts'
import { loginChannelId } from '../../src/infrastructure/integrations/line/login/config.server.ts'
import { removeFirestoreProfile } from '../../src/bootstrap/operations/account/identity-deletion.server.ts'
import { performExpenseClaim } from '../../src/bootstrap/operations/finance/expense-claim.server.ts'
import { startPlatform } from '../../mocks/line/simulator/line-api-simulator.ts'
import { botToken } from '../../mocks/fixtures/line-api-fixtures.ts'
import assert from 'node:assert/strict'
import { createHmac, randomBytes } from 'node:crypto'
import test from 'node:test'
import { parse, safeParse } from 'valibot'
import {
  collectConversationEvents,
  conversationReviewInbox,
  conversationTools,
  operateConversation,
} from '../../src/bootstrap/operations/line-messaging/line-conversation.server.ts'
import { enqueueConversationDigests } from '../../src/bootstrap/operations/line-messaging/conversation-digest.server.ts'
import { digestDay, nextDigestSlot } from '../../src/contexts/repository/contracts/application.ts'
import { conversationInput } from '../../src/contexts/repository/contracts/operations/conversation.input.ts'
import type { SummaryProvider } from '../../src/contexts/repository/contracts/index.ts'
import { conversationEvents } from '../../src/adapters/in/line/conversation-event.ts'
import { processDelivery } from '../../src/bootstrap/operations/line-messaging/line-delivery.server.ts'
import { deliveryOutbox } from '../../src/infrastructure/integrations/line/messaging/delivery/outbox.server.ts'
import { deliveryRetryKey } from '../../src/infrastructure/integrations/line/messaging/delivery/retry-protocol.server.ts'
import {
  conversationDigestPush,
  deliverConversationSummary,
} from '../../src/infrastructure/integrations/line/messaging/group/conversation-delivery.server.ts'
import { receive } from '../../src/bootstrap/operations/line-messaging/receive.server.ts'
import { lineGroupBindings } from '../../src/infrastructure/persistence/iam/firestore/line-group-bindings.server.ts'
import { conversations } from '../../src/infrastructure/persistence/repository/firestore/conversation.server.ts'
import type { Conversation } from '../../src/contexts/repository/contracts/persistence.ts'
import { firestoreFiles } from '../../src/bootstrap/dependencies/content/firestore/files.server.ts'
import { readObject } from '../../src/infrastructure/integrations/firebase-admin/storage/objects.server.ts'
import { firestoreTest } from '../support/firestore.ts'

void test('每日摘要以收件人語言列出已確認事項總數，最多顯示五筆', () => {
  const origin = { groupId: 'group', resourceId: 'repo' }
  const items = Array.from({ length: 6 }, (_, i) => ({ title: 'item-' + i }))
  for (const [locale, heading] of [
    ['zh-TW', '已確認的未結事項與當日行程'],
    ['en', 'Confirmed open items and today’s schedule'],
  ] as const) {
    for (const count of [0, 1, 5, 6]) {
      const { request } = conversationDigestPush(
        'recipient',
        origin,
        0,
        1,
        null,
        items.slice(0, count),
        locale,
      )
      const text = request.messages.map((message) => message.text).join('\n')
      assert.doesNotMatch(text, /Tools|業務工具/)
      const total = locale === 'en' ? ' (' + count + ')' : '（' + count + ' 筆）'
      assert.equal(text.includes(heading), count > 0)
      if (count) assert.ok(text.includes(heading + total))
      assert.deepEqual(
        text.split('\n').filter((line) => line.startsWith('item-')),
        items.slice(0, Math.min(5, count)).map(({ title }) => title),
      )
    }
  }
})

void test('驗簽、授權收集、增量摘要、查詢與私訊；內容收回及撤權使摘要失效', async (t) => {
  const db = firestoreTest(t)
  const scope = {
    destination: 'U' + 'a'.repeat(32),
    groupId: 'C' + 'b'.repeat(32),
    resource: { kind: 'Repository', id: 'repo' } as const,
  }
  const userId = 'U' + 'c'.repeat(32)
  const subject = 'owner'
  const ownerId = 'organization:5ae82743-90c3-4cee-b24a-a12b8a619915'
  const binding = lineGroupBindings(db)
  await db
    .doc('accounts/' + ownerId)
    .set({ members: [subject], directOwners: [subject], version: 1 })
  await db.doc('repositories/repo').set({ ownerId, archived: false })
  await binding.identify(subject, scope.groupId, Date.now())
  assert.equal(
    await db.runTransaction((tx) =>
      binding.bind(
        tx,
        {
          ...scope,
          subject,
          ownerId,
          incarnation: '0',
          capabilities: {},
        },
        Date.now(),
      ),
    ),
    true,
  )
  const run = (action: string, extra: object = {}, provider?: SummaryProvider) =>
    operateConversation(
      subject,
      parse(conversationInput, { ...scope, action, ...extra }),
      db,
      provider,
    )
  const sending = async (events: Array<object>, valid = true) => {
    const body = JSON.stringify({ destination: scope.destination, events })
    return receive(
      new Request('https://app.test/api/line/webhook', {
        method: 'POST',
        body,
        headers: {
          'x-line-signature': valid
            ? createHmac('sha256', 'test').update(body).digest('base64')
            : 'invalid',
        },
      }),
      'test',
      [],
      () => {},
      undefined,
      (batch) => collectConversationEvents(batch.destination, conversationEvents(batch), db),
    )
  }
  const source = { type: 'group', groupId: scope.groupId, userId }
  const message = (id: string, text: string, sourceUser = userId) => ({
    type: 'message',
    mode: 'active',
    source: { ...source, userId: sourceUser },
    timestamp: Date.now(),
    webhookEventId: 'line-' + id,
    message: { id, type: 'text', text },
  })
  assert.equal((await sending([message('pre', '未授權')])).status, 200)
  assert.equal((await db.collection('lineConversations').get()).size, 0)
  const enabled = { notice: '群組已公告並取得作者授權', authors: [userId], retentionHours: 1 }
  assert.equal(
    safeParse(conversationInput, { ...scope, action: 'conversation-enable', ...enabled }).success,
    false,
  )
  assert.deepEqual(
    await run('conversation-enable', { ...enabled, membersNotifiedAndAuthorized: true }),
    { status: 'ok' },
  )
  const attachment = (type: string) => ({
    ...message('media-' + type, ''),
    message: { type, id: 'media-' + type, ...(type === 'file' && { fileName: '收據.PDF' }) },
  })
  await sending([attachment('file')])
  assert.deepEqual((await conversationReviewInbox(subject, db)).reviews, [])
  const original = await run('conversation-query')
  assert.ok('policyId' in original)
  const stopOriginal = () => run('conversation-disable', { policyId: original.policyId })
  assert.deepEqual(await stopOriginal(), { status: 'ok' })
  assert.deepEqual(await stopOriginal(), { status: 'ok' })
  const revocations = await db.collection('lineConversationRevocations').get()
  assert.equal(revocations.size, 1)
  const audit = revocations.docs[0].data()
  assert.deepEqual(Object.keys(audit).sort(), ['actor', 'at', 'policyId', 'result'])
  assert.equal(audit.actor, subject)
  assert.equal(audit.result, 'revoked')
  assert.equal(audit.policyId, original.policyId)
  assert.ok(audit.at.toMillis() > 0)
  await t.test('群組已授權的附件匯入 Files，重送不新增版次', async (subtest) => {
    const platform = await startPlatform()
    subtest.after(() => platform.close())
    for (const [key, value] of Object.entries({
      LINE_MOCK_PLATFORM_URL: platform.baseURL,
      LINE_CHANNEL_ACCESS_TOKEN: botToken,
    })) {
      const previous = process.env[key]
      process.env[key] = value
      subtest.after(() => {
        if (previous === undefined) delete process.env[key]
        else process.env[key] = previous
      })
    }
    const archive = {
      ...enabled,
      archiveAttachmentsToFiles: true,
      membersNotifiedAndAuthorized: true,
    }
    assert.deepEqual(await run('conversation-enable', archive), { status: 'ok' })
    const reader = firestoreFiles(db).reader('repo', subject)
    const file = {
      ...message('media-text-archive', ''),
      message: { type: 'file', id: 'media-text-archive', fileName: '群組紀錄.txt' },
    }
    const unauthorized = {
      ...file,
      source: { ...source, userId: 'U' + '0'.repeat(32) },
    }
    const unsent = {
      ...file,
      message: { ...file.message, id: 'media-text-unsent' },
    }
    assert.equal(
      (
        await sending([
          unauthorized,
          unsent,
          {
            mode: 'active',
            type: 'unsend',
            source,
            timestamp: unsent.timestamp,
            unsend: { messageId: unsent.message.id },
          },
        ])
      ).status,
      200,
    )
    assert.deepEqual(await reader.list(), [])
    assert.equal((await sending([file])).status, 200)
    assert.equal((await sending([file])).status, 200)
    const rows = await reader.list()
    assert.equal(rows?.length, 1)
    const [stored] = rows
    assert.equal(stored.title, file.message.fileName)
    assert.equal(stored.version, 1)
    const versions = await reader.history(stored.fileId)
    assert.equal(versions.length, 1)
    assert.ok(versions[0].file)
    assert.ok((await (await readObject(versions[0].file.path)).text()).length > 0)
    assert.equal(await firestoreFiles(db).reader('repo', 'other').list(), undefined)
    const active = await run('conversation-query')
    assert.ok('policyId' in active)
    assert.deepEqual(await run('conversation-disable', { policyId: active.policyId }), {
      status: 'ok',
    })
  })
  const contentPolicy = {
    ...enabled,
    membersNotifiedAndAuthorized: true,
    processAttachmentContent: true,
  }
  assert.equal(
    safeParse(conversationInput, { ...scope, action: 'conversation-enable', ...contentPolicy })
      .success,
    false,
  )
  assert.deepEqual(
    await run('conversation-enable', { ...contentPolicy, candidateTimeZone: 'Asia/Taipei' }),
    { status: 'ok' },
  )
  const picture = attachment('image')
  const withdraw = {
    mode: 'active',
    type: 'unsend',
    source,
    timestamp: Date.now(),
    unsend: { messageId: picture.message.id },
  }
  // 一批事件內先收回再重送；無須取得憑證或原檔即可完成失效。
  assert.equal((await sending([picture, withdraw, picture])).status, 200)
  await sending([
    {
      ...picture,
      source: { ...source, userId: 'U' + '0'.repeat(32) },
      message: { type: 'image', id: 'not-authorized' },
    },
  ])
  await sending([
    {
      ...picture,
      message: {
        type: 'image',
        id: 'external',
        contentProvider: { type: 'external', originalContentUrl: 'https://example.invalid/image' },
      },
    },
  ])
  const query = await run('conversation-query')
  assert.ok('policyId' in query && query.policyId)
  assert.deepEqual(await run('conversation-retry', { policyId: query.policyId }), { status: 'ok' })
  assert.deepEqual(
    await operateConversation(
      'another',
      parse(conversationInput, {
        ...scope,
        action: 'conversation-retry',
        policyId: query.policyId,
      }),
      db,
    ),
    { status: 'forbidden' },
  )
  assert.equal(
    safeParse(conversationInput, {
      ...scope,
      ...enabled,
      membersNotifiedAndAuthorized: true,
      action: 'conversation-enable',
      includeMediaInAnswers: true,
    }).success,
    false,
  )
  assert.ok('media' in query)
  assert.deepEqual(query.media, [{ id: 'external', attachment: 'image', state: 'excluded' }])
  assert.deepEqual((await conversationReviewInbox(subject, db)).reviews, [])
  assert.deepEqual((await conversationTools(subject, db)).items, [])
  await t.test('同群壞 PDF、暫時取檔失敗與服務設定錯誤各自恢復', async (subtest) => {
    const platform = await startPlatform()
    subtest.after(() => platform.close())
    for (const [key, value] of Object.entries({
      LINE_MOCK_PLATFORM_URL: platform.baseURL,
      LINE_CHANNEL_ACCESS_TOKEN: botToken,
      OPENAI_API_KEY: 'local-test',
    })) {
      const previous = process.env[key]
      process.env[key] = value
      subtest.after(() => {
        if (previous === undefined) delete process.env[key]
        else process.env[key] = previous
      })
    }
    const fetchOriginal = globalThis.fetch
    let pdfError = 'invalid_pdf'
    let conflictingCalls = 0
    let introduceChanges = false
    let parsedImages = 0
    subtest.mock.method(globalThis, 'fetch', async (url: RequestInfo | URL, init?: RequestInit) => {
      if (
        (url instanceof Request ? url.url : url.toString()) !==
        'https://api.openai.com/v1/responses'
      )
        return fetchOriginal(url, init)
      const payload = JSON.parse(
        typeof init?.body === 'string' ? init.body : assert.fail('Expected a JSON string'),
      )
      let response: unknown
      if (payload.text.format.name === 'source_text') {
        if (payload.input[0].content[1].type === 'input_file')
          return Response.json({ error: { code: pdfError } }, { status: 400 })
        parsedImages++
        response = { text: '圖片來源' }
      } else {
        if (introduceChanges && conflictingCalls < 3) {
          conflictingCalls++
          await collectConversationEvents(
            scope.destination,
            [
              {
                groupId: scope.groupId,
                event: {
                  kind: 'message',
                  id: 'concurrent-' + conflictingCalls,
                  author: userId,
                  at: Date.now(),
                  text: '補充來源',
                },
              },
            ],
            db,
          )
        }
        const batch = JSON.parse(payload.input)
        const currentSource = batch.messages.find((m: { text: string }) => m.text === '核對報價')
        response = {
          changes:
            currentSource && batch.pending.includes(currentSource.id)
              ? [
                  {
                    title: currentSource.text,
                    kind: 'task',
                    sources: [currentSource.id],
                    dateRole: 'none',
                    activityQuote: currentSource.text,
                    date: null,
                    dateQuote: null,
                    deadlineQualifier: null,
                    assignee: null,
                    target: null,
                    cancel: false,
                  },
                ]
              : [],
        }
      }
      return Response.json({
        status: 'completed',
        output: [{ content: [{ type: 'output_text', text: JSON.stringify(response) }] }],
      })
    })
    const file = (kind: 'pdf' | 'image', id: string) => ({
      ...message(id, ''),
      message: { type: kind === 'pdf' ? 'file' : 'image', fileName: 'test.pdf', id },
    })
    const events = [
      file('pdf', 'media-pdf-corrupt'),
      file('image', 'media-image-retry-first'),
      file('image', 'media-image-next'),
      message('work', '核對報價'),
    ]
    await assert.rejects(sending(events), /需要重送/)
    assert.equal(parsedImages, 1)
    const getState = () =>
      db.runTransaction((tx) => conversations(db, scope.destination, scope.groupId).read(tx))
    const first = await getState()
    assert.equal(
      first?.messages.find((m) => m.id === 'media-pdf-corrupt')?.parsed?.state,
      'excluded',
    )
    assert.ok(first.candidates?.some((c) => c.title === '核對報價'))
    assert.equal((await sending(events)).status, 200)
    assert.equal(parsedImages, 2)
    pdfError = 'invalid_request_error'
    const misconfigured = [file('pdf', 'media-pdf-config')]
    assert.equal((await sending(misconfigured)).status, 200)
    assert.deepEqual(
      (await getState())?.messages.find((m) => m.id === 'media-pdf-config')?.parsed,
      { state: 'blocked', status: 400 },
    )
    pdfError = 'invalid_pdf'
    await sending(misconfigured)
    assert.equal(
      (await getState())?.messages.find((m) => m.id === 'media-pdf-config')?.parsed?.state,
      'blocked',
    )
    assert.equal((await run('conversation-retry', { policyId: query.policyId })).status, 'ok')
    assert.equal(
      (await getState())?.messages.find((m) => m.id === 'media-pdf-config')?.parsed?.state,
      'excluded',
    )
    introduceChanges = true
    const stale = [message('source-under-contention', '驗收日期')]
    await assert.rejects(sending(stale), /需要重送/)
    assert.equal(conflictingCalls, 2)
    assert.ok((await getState())?.extractionPending?.includes('source-under-contention'))
    introduceChanges = false
    assert.equal((await sending(stale)).status, 200)
    const recovered = await getState()
    assert.equal(recovered?.extractionPending?.length ?? 0, 0)
    assert.equal(recovered?.messages.filter((m) => m.id === 'source-under-contention').length, 1)
  })
  assert.deepEqual(await stopOriginal(), { status: 'conflict' })
  assert.deepEqual(await run('conversation-disable', { policyId: query.policyId }), {
    status: 'ok',
  })
  await run('conversation-enable', {
    ...enabled,
    membersNotifiedAndAuthorized: true,
    collectAttachmentMetadata: true,
  })
  const metadata = await run('conversation-query')
  assert.ok('policyId' in metadata)
  await sending(['image', 'file', 'audio'].map(attachment))
  const media = (await conversationReviewInbox(subject, db)).reviews
  assert.deepEqual(
    media
      .map((row) => ('attachment' in row ? row.attachment : undefined))
      .sort((left, right) =>
        (left ?? '') < (right ?? '') ? -1 : (left ?? '') > (right ?? '') ? 1 : 0,
      ),
    ['audio', 'image', 'pdf'],
  )
  for (const row of media) {
    assert.equal((await run('conversation-confirm', row)).status, 'ok')
  }
  assert.equal((await conversationTools(subject, db)).items.length, 3)
  const noText = await run('conversation-summary', {}, () => {
    return Promise.reject(Error('附件中繼資料不可傳給模型'))
  })
  assert.equal(noText.status, 'ok')
  for (const row of media) await run('conversation-delete-message', { messageId: row.messageId })
  const submitted = message('review', '行程：2026-12-15 核對日期')
  await Promise.all([sending([submitted]), sending([submitted])])
  const { reviews } = await conversationReviewInbox(subject, db)
  assert.equal(reviews.length, 1)
  assert.equal(reviews[0]?.text, submitted.message.text)
  assert.deepEqual((await conversationReviewInbox('another', db)).reviews, [])
  assert.deepEqual((await conversationTools(subject, db)).items, [])
  const confirm = () => run('conversation-confirm', reviews[0])
  assert.deepEqual(await Promise.all([confirm(), confirm()]), [{ status: 'ok' }, { status: 'ok' }])
  assert.deepEqual((await conversationReviewInbox(subject, db)).reviews, [])
  assert.deepEqual(
    (await conversationTools(subject, db)).items.map((row) => row.item),
    [{ kind: 'event', title: '核對日期', date: '2026-12-15' }],
  )
  assert.deepEqual((await conversationTools('another', db)).items, [])
  await sending([submitted])
  assert.deepEqual((await conversationReviewInbox(subject, db)).reviews, [])
  await run('conversation-delete-message', { messageId: 'review' })
  assert.deepEqual(await confirm(), { status: 'conflict' })
  assert.deepEqual((await conversationTools(subject, db)).items, [])
  await sending([message('too-long', '報帳：TWD 1 ' + '費'.repeat(513))])
  const [oversized] = (await conversationReviewInbox(subject, db)).reviews
  assert.equal((await run('conversation-confirm', oversized)).status, 'invalid')
  assert.equal((await db.collection('financeExpenseClaims').get()).size, 0)
  assert.equal((await conversationReviewInbox(subject, db)).reviews.length, 1)
  await run('conversation-delete-message', { messageId: 'too-long' })
  const tools = [
    message('tool-task', '待辦：查驗存貨'),
    message('tool-reminder', '提醒：2026-12-15 通知值班'),
    message('tool-announcement', '公告：工區暫停開放'),
    message('tool-expense', '報帳：TWD 27.50 ' + '費'.repeat(512)),
  ]
  await sending(tools)
  for (const row of (await conversationReviewInbox(subject, db)).reviews)
    assert.equal((await run('conversation-confirm', row)).status, 'ok')
  const toolRows = (await conversationTools(subject, db)).items
  assert.equal(toolRows.length, tools.length)
  for (const item of toolRows.filter((row) => ['task', 'reminder'].includes(row.item.kind))) {
    const complete = () => run('conversation-complete-item', item)
    assert.deepEqual(await Promise.all([complete(), complete()]), [
      { status: 'ok' },
      { status: 'ok' },
    ])
    const completed = (await conversationTools(subject, db)).items.find(
      (row) => row.sourceId === item.sourceId,
    )
    assert.ok(completed?.completedAt)
  }
  const task = (await db.collection('projectTasks').get()).docs[0].data()
  assert.equal(task.value.dueOn, null)
  assert.equal('projectId' in task.value, false)
  assert.equal(task.source.id, 'tool-task')
  const calendar = (await db.collection('scheduleCalendarEntries').get()).docs.map((doc) =>
    doc.data(),
  )
  assert.equal(calendar.length, 2)
  assert.ok(calendar.every(({ value }) => value.date === '2026-12-15' && !('startsAt' in value)))
  const announcement = (await db.collection('contentAnnouncements').get()).docs[0].data()
  assert.equal(announcement.value.sourceSubject, subject)
  const expense = (await db.collection('financeExpenseClaims').get()).docs[0].data()
  assert.equal(expense.value.state, 'awaiting-evidence')
  assert.equal(expense.value.amount, '27.50')
  assert.equal('evidence' in expense.value, false)
  for (const [collection, id, field, value] of [
    ['projectTasks', 'tool-task', 'source.id', 'another-task'],
    ['scheduleCalendarEntries', 'tool-reminder', 'source.version', 999],
    ['contentAnnouncements', 'tool-announcement', 'source.policyId', 'another-policy'],
    ['financeExpenseClaims', 'tool-expense', 'source.origin', 'another-origin'],
  ] as const) {
    const stored = (await db.collection(collection).get()).docs.find(
      (doc) => doc.get('source.id') === id,
    )!
    const corrupted = await stored.ref.update({ [field]: value })
    const visible = (await conversationTools(subject, db)).items
    assert.equal(visible.length, toolRows.length - 1, collection)
    assert.ok((await stored.ref.get()).updateTime?.isEqual(corrupted.writeTime))
    await stored.ref.set(stored.data())
  }
  const expenseRow = toolRows.find((row) => row.item.kind === 'expense')!
  const receipt = { fileId: 'tool-receipt', revisionId: 'tool-revision' }
  assert.equal(
    (await run('conversation-submit-expense', { ...expenseRow, evidence: receipt })).status,
    'invalid',
  )
  assert.equal((await db.collection('financeExpenseClaims').get()).size, 1)
  await db
    .doc('fileRevisions/' + receipt.revisionId)
    .set({ repositoryId: 'repo', fileId: receipt.fileId, version: 1 })
  const submit = () => run('conversation-submit-expense', { ...expenseRow, evidence: receipt })
  assert.deepEqual(await Promise.all([submit(), submit()]), [{ status: 'ok' }, { status: 'ok' }])
  assert.equal(
    (
      await run('conversation-submit-expense', {
        ...expenseRow,
        evidence: { ...receipt, revisionId: 'other' },
      })
    ).status,
    'conflict',
  )
  const claims = await db.collection('financeExpenseClaims').get()
  assert.equal(claims.size, 1)
  const claim = claims.docs[0].data()
  assert.equal(claim.description, '費'.repeat(512))
  assert.equal(claim.amount, 2750)
  assert.equal(claim.currency, 'TWD')
  assert.deepEqual(claim.evidence, receipt)
  assert.equal(claim.conversationSource.originalAmount, '27.50')
  assert.equal(claim.conversationSource.id, 'tool-expense')
  const approval = {
    ownerId,
    repositoryId: 'repo',
    id: claim.id,
    action: 'approve',
    version: 1,
  } as const
  assert.equal((await performExpenseClaim({ subject }, approval, db)).status, 'conflict')
  const otherOwner = 'finance-reviewer'
  await db
    .doc('accounts/' + ownerId)
    .set({ members: [subject, otherOwner], directOwners: [subject, otherOwner] }, { merge: true })
  assert.equal((await performExpenseClaim({ subject: otherOwner }, approval, db)).status, 'ok')
  assert.equal((await submit()).status, 'ok')
  assert.equal(
    (await conversationTools(subject, db)).items.find((row) => row.item.kind === 'expense')?.expense
      ?.state,
    'approved',
  )
  const approvedClaim = (await claims.docs[0].ref.get()).data()
  await db.doc('fileRevisions/' + receipt.revisionId).delete()
  assert.equal(
    (await conversationTools(subject, db)).items.some((row) => row.item.kind === 'expense'),
    false,
  )
  assert.equal((await submit()).status, 'invalid')
  assert.deepEqual((await claims.docs[0].ref.get()).data(), approvedClaim)
  assert.deepEqual((await conversationTools(otherOwner, db)).items, [])
  const announcementRow = toolRows.find((row) => row.item.kind === 'announcement')!
  const stale = { ...announcementRow, sourceVersion: announcementRow.sourceVersion - 1 }
  assert.equal((await run('conversation-withdraw-announcement', stale)).status, 'conflict')
  assert.deepEqual(
    (await conversationTools(subject, db)).items.find(
      (row) => row.sourceId === announcementRow.sourceId,
    ),
    announcementRow,
  )
  assert.deepEqual((await db.collection('contentAnnouncements').get()).docs[0].data(), announcement)
  assert.equal((await run('conversation-withdraw-announcement', announcementRow)).status, 'ok')
  assert.equal((await run('conversation-withdraw-announcement', announcementRow)).status, 'ok')
  assert.equal(
    (await conversationTools(subject, db)).items.some((row) => row.item.kind === 'announcement'),
    false,
  )
  const snapshot = await db.runTransaction((tx) =>
    conversations(db, scope.destination, scope.groupId).read(tx),
  )
  assert.ok(snapshot?.messages.every((row) => row.completedAt === undefined))
  for (const item of tools) await run('conversation-delete-message', { messageId: item.message.id })
  assert.equal((await submit()).status, 'conflict')
  assert.equal((await db.collection('financeExpenseClaims').get()).size, 1)
  assert.deepEqual((await conversationTools(subject, db)).items, [])
  const first = message('first', '第一則')
  assert.equal((await sending([first], false)).status, 403)
  const deliveries = await Promise.all([
    sending([first, message('other', '排除', 'U' + 'e'.repeat(32))]),
    sending([first]),
  ])
  assert.deepEqual(
    deliveries.map(({ status }) => status),
    [200, 200],
  )
  assert.deepEqual(await run('conversation-query'), {
    status: 'ok',
    policyId: metadata.policyId,
    summary: null,
    collected: 1,
    covered: 0,
  })
  await assert.rejects(
    run('conversation-summary', {}, () =>
      Promise.resolve([{ title: '錯', detail: '錯', sources: ['unknown'] }]),
    ),
    /契約/,
  )
  const firstSummary = await run('conversation-summary', {}, ({ messages }) =>
    Promise.resolve([
      { title: '主題', detail: '第一個版本', sources: messages.map(({ id }) => id) },
    ]),
  )
  assert.equal(firstSummary.status, 'ok')
  const answer = await run('conversation-ask', { question: '第一則是什麼？' }, (input) =>
    Promise.try(() => {
      assert.equal(input.question, '第一則是什麼？')
      assert.deepEqual(
        input.messages.map((itemMessage) => itemMessage.id),
        ['first'],
      )
      return [{ title: '回答', detail: '第一則', sources: ['first'] }]
    }),
  )
  assert.equal(answer.status, 'ok')
  assert.deepEqual(await run('conversation-query'), firstSummary)

  assert.equal((await sending([message('second', '第二則')])).status, 200)
  const secondSummary = await run('conversation-summary', {}, ({ previous, messages }) =>
    Promise.try(() => {
      assert.deepEqual(
        messages.map(({ id }) => id),
        ['second'],
      )
      return [...previous, { title: '新增', detail: '第二個版本', sources: ['second'] }]
    }),
  )
  assert.equal(secondSummary.status, 'ok')
  const latest = await run('conversation-query')
  assert.ok('summary' in latest && latest.summary)
  assert.equal(latest.covered, 2)
  const acceptKeys: Array<string> = []
  const deliveredText: Array<string> = []
  const client = {
    pushMessage(
      request: { to: string; messages: Array<{ type: string; text?: string }> },
      key?: string,
    ) {
      return Promise.try(() => {
        assert.equal(request.to, userId)
        deliveredText.push(...request.messages.map((itemMessage) => itemMessage.text ?? ''))
        acceptKeys.push(String(key))
        return { sentMessages: [] }
      })
    },
  }
  await deliverConversationSummary(
    client,
    userId,
    scope.destination,
    'summary-event',
    latest.summary,
    deliveryOutbox(db),
    Date.now(),
    'en',
  )
  await deliverConversationSummary(
    client,
    userId,
    scope.destination,
    'summary-event',
    latest.summary,
    deliveryOutbox(db),
    Date.now(),
  )
  assert.equal(acceptKeys.length, 1)
  assert.ok(deliveredText.every((text) => text.includes('AI summary | ')))
  assert.equal(await deliveryOutbox(db).pinnedLocale(acceptKeys[0]), 'en')
  const digest = conversationDigestPush(
    userId,
    { groupId: scope.groupId, resourceId: 'repo' },
    Date.now() - 1000,
    Date.now(),
    null,
    [{ title: '原始事項' }],
    'en',
  )
  assert.match(digest.request.messages.map((m) => m.text).join('\n'), /Group digest.*\n/)
  assert.match(digest.request.messages.map((m) => m.text).join('\n'), /原始事項/)
  const lostEvent = 'manual-response-lost'
  let manualCalls = 0
  const interrupted = {
    pushMessage() {
      return Promise.try(() => {
        manualCalls++
        throw Error('回應遺失')
      })
    },
  }
  const manual = (summary?: NonNullable<typeof latest.summary>) =>
    deliverConversationSummary(
      interrupted,
      userId,
      scope.destination,
      lostEvent,
      summary,
      deliveryOutbox(db),
      Date.now(),
    )
  await assert.rejects(manual(latest.summary), /回應遺失/)
  assert.equal(await manual(), false)
  assert.equal(await manual(latest.summary), false)
  assert.equal(manualCalls, 1)
  assert.equal(
    await deliveryOutbox(db).status(
      deliveryRetryKey(['conversation-summary', scope.destination, lostEvent]),
    ),
    'unconfirmed',
  )

  assert.equal(
    (
      await sending([
        {
          type: 'unsend',
          mode: 'active',
          source,
          timestamp: Date.now(),
          unsend: { messageId: 'first' },
        },
        first,
      ])
    ).status,
    200,
  )
  assert.deepEqual(await run('conversation-query'), {
    status: 'ok',
    policyId: metadata.policyId,
    summary: null,
    collected: 1,
    covered: 0,
  })
  const outdated = await run('conversation-summary', {}, async () => {
    assert.deepEqual(await run('conversation-delete-message', { messageId: 'second' }), {
      status: 'ok',
    })
    return [{ title: '晚到回應', detail: '不應提交', sources: ['second'] }]
  })
  assert.equal(outdated.status, 'conflict')
  assert.deepEqual(await run('conversation-query'), {
    status: 'ok',
    policyId: metadata.policyId,
    summary: null,
    collected: 0,
    covered: 0,
  })
  await db.doc('accounts/' + ownerId).update({ members: [], directOwners: [], version: 2 })
  assert.deepEqual(await run('conversation-query'), { status: 'forbidden' })
  assert.equal((await sending([message('third', '不得保存')])).status, 200)
  assert.equal((await db.collection('lineConversations').get()).size, 0)
})

void test('新資源只接替已失效政策，無須等 TTL 刪檔；舊世代無法停用新群組', async (t) => {
  const db = firestoreTest(t)
  const ownerId = 'organization:5ae82743-90c3-4cee-b24a-a12b8a619915'
  const subject = 'manager'
  const groupId = 'C' + 'b'.repeat(32)
  const destination = 'U' + 'a'.repeat(32)
  await db
    .doc('accounts/' + ownerId)
    .set({ members: [subject], directOwners: [subject], version: 1 })
  const bindings = lineGroupBindings(db)
  const run = (id: string, fields: object) =>
    operateConversation(
      subject,
      parse(conversationInput, {
        resource: { kind: 'Repository', id },
        groupId,
        destination,
        ...fields,
      }),
      db,
    )
  for (const id of ['old', 'new']) {
    await db.doc('repositories/' + id).set({ ownerId, archived: false })
    const now = Date.now()
    await bindings.identify(subject, groupId, now)
    assert.ok(
      await db.runTransaction((tx) =>
        bindings.bind(
          tx,
          {
            resource: { kind: 'Repository', id },
            ownerId,
            groupId,
            subject,
            incarnation: '0',
            capabilities: {},
          },
          now,
        ),
      ),
    )
  }
  const enable = {
    action: 'conversation-enable',
    authors: [destination],
    notice: '已告知',
    membersNotifiedAndAuthorized: true,
    retentionHours: 1,
  }
  assert.equal((await run('old', enable)).status, 'ok')
  const old = await run('old', { action: 'conversation-query' })
  assert.ok('policyId' in old)
  assert.equal((await run('new', enable)).status, 'conflict')
  const store = conversations(db, destination, groupId)
  await db.runTransaction(async (tx) => {
    const r = (await store.read(tx))!
    store.save(tx, {
      ...r,
      policy: { ...r.policy, expiresAt: Date.now() - 1 },
      messages: [{ id: 'private', text: '舊資料', at: r.policy.startedAt }],
    })
  })
  assert.equal((await run('new', enable)).status, 'ok')
  const current = await run('new', { action: 'conversation-query' })
  assert.ok('policyId' in current && 'collected' in current)
  assert.notEqual(current.policyId, old.policyId)
  assert.equal(current.collected, 0)
  assert.equal(
    (await run('old', { action: 'conversation-disable', policyId: old.policyId })).status,
    'conflict',
  )
  assert.equal(
    (await run('new', { action: 'conversation-disable', policyId: old.policyId })).status,
    'conflict',
  )
  assert.deepEqual(await run('new', { action: 'conversation-query' }), current)
})

void test('跨頁工具讀取與到期摘要分批保留 61 個群組及前期紀錄', async (t) => {
  const db = firestoreTest(t)
  const ownerId = 'organization:5ae82743-90c3-4cee-b24a-a12b8a619915'
  const resource = { kind: 'Repository' as const, id: 'scheduled' }
  const slot = nextDigestSlot(Date.now())
  const subject = 'manager'
  const destination = 'U' + 'a'.repeat(32)
  const batch = db.batch()
  batch.set(db.doc('accounts/' + ownerId), {
    members: [subject],
    directOwners: [subject],
    version: 1,
  })
  batch.set(db.doc('repositories/' + resource.id), { ownerId, archived: false })
  batch.set(db.doc('users/' + subject), { displayName: 'Manager', interfaceLocale: 'en' })
  const groups = Array.from({ length: 61 }, (_, i) => 'C' + i.toString(16).padStart(32, '0'))
  for (const groupId of groups) {
    batch.set(db.collection('lineGroupBindings').doc(groupId), {
      resource,
      scope: JSON.stringify(['Repository', resource.id]),
      groupId,
      state: 'active',
      ownerId,
      incarnation: '0',
      revision: 'r',
      capturedAt: slot - digestDay,
    })
  }
  await batch.commit()
  await db.runTransaction((tx) =>
    Promise.try(() => {
      for (const [i, groupId] of groups.entries())
        conversations(db, destination, groupId).save(tx, {
          policy: {
            id: groupId,
            subject,
            resource,
            bindingRevision: 'r',
            notice: '已告知',
            authors: [destination],
            startedAt: slot - 2 * digestDay,
            expiresAt: slot + digestDay,
          },
          revision: 1,
          messages: [],
          removed: [],
          summary: null,
          digestVersion: 1,
          digest: {
            since: slot - 2 * digestDay,
            nextAt: i === 0 ? slot - digestDay : slot,
            notice: '已告知',
            recipient: destination,
          },
        })
    }),
  )
  const tools = await conversationTools(subject, db, true)
  assert.deepEqual(tools.digestGroups?.map((g) => g.groupId).sort(), groups)
  assert.equal(await enqueueConversationDigests(db, () => slot), 59)
  assert.equal(await enqueueConversationDigests(db, () => slot), 2)
  assert.equal(await enqueueConversationDigests(db, () => slot), 0)
  const jobs = (await db.collection('lineDeliveries').get()).docs
  assert.equal(jobs.length, 62)
  assert.ok(jobs.every((job) => job.get('digest.locale') === 'en'))
  await db.doc('users/' + subject).update({ interfaceLocale: 'zh-TW' })
  assert.equal(await enqueueConversationDigests(db, () => slot), 0)
  const pinned = (await db.collection('lineDeliveries').get()).docs
  assert.ok(pinned.every((job) => job.get('digest.locale') === 'en'))
  assert.deepEqual(
    jobs
      .filter((j) => j.get('state') === 'pending' && j.get('digest.slot') === slot)
      .map((j) => j.get('digest.groupId'))
      .sort((left, right) =>
        (left ?? '') < (right ?? '') ? -1 : (left ?? '') > (right ?? '') ? 1 : 0,
      ),
    groups,
  )
  const expired = jobs.filter((j) => j.get('state') === 'expired')
  assert.equal(expired.length, 1)
  assert.equal(expired[0].get('digest.slot'), slot - digestDay)
})

void test('群組快照容納上限資料，訊息順序改變後仍讀回相同的來源識別', async (t) => {
  const db = firestoreTest(t)
  const store = conversations(db, 'destination', 'group')
  const messages = Array.from({ length: 100 }, (_, i) => ({
    id: String(i).padStart(128, 'm'),
    at: i,
    text: '件'.repeat(251) + '.pdf',
    attachment: 'pdf' as const,
    parsed: { state: 'ready' as const, text: '文'.repeat(1000) },
    author: 'author',
  }))
  const sources = messages.map((m) => m.id)
  const record: Conversation = {
    policy: {
      id: 'policy',
      resource: { kind: 'Repository', id: 'repo' },
      bindingRevision: 'rev',
      subject: 'owner',
      authors: ['author'],
      notice: '測試',
      processAttachmentContent: true,
      candidateTimeZone: 'Asia/Taipei',
      startedAt: 1,
      expiresAt: Date.now() + 3600000,
    },
    revision: 1,
    messages,
    removed: Array.from({ length: 500 }, (_, i) => String(i).padStart(128, 'r')),
    summary: null,
    candidates: Array.from({ length: 200 }, (_, i) => ({
      id: String(i),
      revision: 1,
      status: 'pending',
      kind: 'event',
      title: '會'.repeat(200),
      date: null,
      assignee: '人'.repeat(100),
      sources,
    })),
  }
  await db.runTransaction((tx) => Promise.try(() => store.save(tx, record)))
  await db.runTransaction(async (tx) => {
    const saved = await store.read(tx)
    assert.deepEqual(saved?.candidates, record.candidates)
    store.save(tx, { ...saved!, messages: [...messages].reverse() })
  })
  const restored = await db.runTransaction((tx) => store.read(tx))
  assert.deepEqual(restored?.candidates, record.candidates)
  const summary = {
    topics: Array.from({ length: 5 }, () => ({
      title: '題'.repeat(80),
      detail: '摘'.repeat(400),
      sources: sources.slice(0, 5),
    })),
    covered: sources,
    range: { from: 0, until: 100 },
  }
  record.digestVersion = 1
  record.digest = {
    recipient: 'U' + 'a'.repeat(32),
    notice: '合成壓力測試',
    since: 1,
    nextAt: 86400000,
    cached: { slot: 10, revision: record.revision, summary },
  }
  record.summary = summary
  await db.runTransaction((tx) => Promise.try(() => store.save(tx, record)))
  const [packed] = (await db.collection('lineConversations').get()).docs
  const bytes = Buffer.byteLength(
    JSON.stringify(packed.data(), (_k, v) =>
      v?.type === 'Buffer' ? Buffer.from(v.data).toString('base64') : v,
    ),
  )
  let attempts = 0
  const started = performance.now()
  await Promise.all(
    Array.from({ length: 6 }, () =>
      db.runTransaction(async (tx) => {
        const r = await store.read(tx)
        assert.ok(r?.digest)
        attempts++
        store.advanceDigest(tx, r.digest.nextAt + 1)
      }),
    ),
  )
  const next = await db.runTransaction((tx) => store.read(tx))
  assert.equal(next?.digest?.nextAt, 86400006)
  assert.deepEqual(next.digest.cached?.summary, summary)
  assert.deepEqual(next.summary?.range, { from: 0, until: 100 })
  t.diagnostic(
    '最大合成快照 JSON（位元組採 base64） ' +
      bytes +
      ' bytes；6 次並行游標提交 ' +
      attempts +
      ' 輪讀取，' +
      Math.round(performance.now() - started) +
      ' ms',
  )
})

void test('LINE 接受後回應遺失，來源收回或內容更新會終止舊 key', async (t) => {
  const db = firestoreTest(t)
  const queue = deliveryOutbox(db)
  for (const revoked of [true, false]) {
    const job = {
      destination: 'bot',
      groupId: 'group',
      policyId: String(revoked),
      version: 1,
      slot: 1,
    }
    const now = Date.now()
    await firestoreUnitOfWork(db).run((scope) =>
      Promise.try(() => queue.addDigest(scope, job, now + 86_400_000, now, 'pending')),
    )
    const key = deliveryRetryKey(['conversation-digest', job.policyId, '1'])
    const original = {
      method: 'pushMessage',
      request: { to: 'user', messages: [{ type: 'text', text: '第一版' }] },
    } as const
    let calls = 0
    const client = {
      pushMessage() {
        return Promise.try(() => {
          calls++
          throw Error('已接受，回應遺失')
        })
      },
      multicast: assert.fail,
      broadcast: assert.fail,
      narrowcast: assert.fail,
    }
    await processDelivery(queue, client, now, undefined, () =>
      Promise.resolve({
        ...original,
        request: { ...original.request, messages: [...original.request.messages] },
      }),
    )
    assert.equal(await queue.status(key), 'pending')
    await processDelivery(queue, client, now + 5000, undefined, () =>
      Promise.resolve(
        revoked
          ? undefined
          : {
              method: 'pushMessage',
              request: { to: 'user', messages: [{ type: 'text', text: '第二版' }] },
            },
      ),
    )
    assert.equal(calls, 1)
    assert.equal(await queue.status(key), 'unconfirmed')
    const saved = (await db.collection('lineDeliveries').doc(key).get()).data()
    assert.doesNotMatch(JSON.stringify(saved), /第一版|第二版/)
  }
})

void test('取得連線後租約已到期，舊消費者無法開始派送或覆寫狀態', async (t) => {
  const db = firestoreTest(t)
  const outbox = deliveryOutbox(db)
  const key = deliveryRetryKey(['late-transport'])
  const delivery = {
    method: 'pushMessage',
    request: { to: 'U' + '1'.repeat(32), messages: [{ type: 'text', text: 'test' }] },
  } as const
  await outbox.enqueue(
    key,
    { ...delivery, request: { ...delivery.request, messages: [...delivery.request.messages] } },
    0,
  )
  let now = 0
  const send = () => Promise.try(() => assert.fail('禁止逾時派送'))
  await processDelivery(
    outbox,
    () =>
      Promise.try(() => {
        now = 30000
        return { pushMessage: send, multicast: send, broadcast: send, narrowcast: send }
      }),
    () => now,
  )
  await outbox.settle(key, 1, 'accepted', () => now)
  assert.equal(await outbox.status(key), 'pending')
  assert.equal((await outbox.claim(now))?.attempts, 2)
})

void test('摘要訂閱具名命令在同一政策交易提交，競爭版本及非本人收件者不修改狀態', async (t) => {
  const db = firestoreTest(t)
  const recipient = 'U' + randomBytes(16).toString('hex')
  const subject = await lineIdentity.registerVerifiedLineIdentity(loginChannelId(), recipient)
  t.after(() => removeFirestoreProfile(subject))
  const ownerId = 'organization:' + crypto.randomUUID()
  const scope = {
    destination: 'U' + 'a'.repeat(32),
    groupId: 'C' + 'b'.repeat(32),
    resource: { kind: 'Repository', id: 'digest' } as const,
  }
  await db
    .doc('accounts/' + ownerId)
    .set({ members: [subject], directOwners: [subject], version: 1 })
  await db.doc('repositories/digest').set({ ownerId, archived: false })
  const bindings = lineGroupBindings(db)
  await bindings.identify(subject, scope.groupId, Date.now())
  assert.ok(
    await db.runTransaction((tx) =>
      bindings.bind(
        tx,
        { ...scope, subject, ownerId, incarnation: '0', capabilities: {} },
        Date.now(),
      ),
    ),
  )
  assert.equal(
    (
      await operateConversation(
        subject,
        parse(conversationInput, {
          ...scope,
          action: 'conversation-enable',
          authors: [recipient],
          notice: '已告知',
          retentionHours: 168,
          membersNotifiedAndAuthorized: true,
        }),
        db,
      )
    ).status,
    'ok',
  )
  const store = conversations(db, scope.destination, scope.groupId)
  const read = () => db.runTransaction((tx) => store.read(tx), { readOnly: true })
  const original = await read()
  assert.ok(original)
  const input = {
    ...scope,
    subject,
    action: 'subscribe',
    policyId: original.policy.id,
    version: 0,
    recipient,
    notice: '每日摘要',
  } as const
  const send = async (data: unknown) => {
    const parsed = parse(digestContract.input, data)
    return parse(
      digestContract.outputFor(parsed),
      await operateDigestSubscription({ subject }, parsed, db),
    )
  }
  assert.equal((await send({ ...input, recipient: 'U' + 'f'.repeat(32) })).status, 'forbidden')
  assert.deepEqual(await read(), original)
  const accepted = await send(input)
  assert.deepEqual(accepted, { status: 'ok', state: 'subscribed', policyId: original.policy.id })
  const subscribed = await read()
  assert.equal(subscribed?.digestVersion, 1)
  assert.equal(subscribed.digest?.recipient, recipient)
  assert.deepEqual(await send(input), accepted)
  assert.deepEqual(await read(), subscribed)
  assert.equal((await send({ ...input, notice: '不同意圖' })).status, 'conflict')
  assert.deepEqual(await read(), subscribed)
  const cancel = {
    ...scope,
    subject,
    action: 'cancel',
    policyId: original.policy.id,
    version: 1,
  } as const
  assert.equal((await send({ ...cancel, version: 0 })).status, 'conflict')
  assert.deepEqual(await read(), subscribed)
  assert.deepEqual(await send(cancel), {
    status: 'ok',
    state: 'cancelled',
    policyId: original.policy.id,
  })
  const cancelled = await read()
  assert.equal(cancelled?.digestVersion, 2)
  assert.equal(cancelled.digest, undefined)
  assert.equal((await send(cancel)).status, 'ok')
  assert.deepEqual(await read(), cancelled)
  assert.equal((await db.collection('lineDeliveries').get()).size, 0)
})
