/*
# 對話輸出 Adapter

## Purpose

防止模型回覆被錯誤採用、錯引來源或讓暫時性的附件失敗失去重試機會。

```ts
assistantCheck(request) // → only the fixed answer passes
summarizeConversation(input, request) // → citations retain message identities
extractConversationCandidates(input, request) // → unknown citations rejected
conversationMedia(download, transcribe) // → short text resolved locally
```

## Scope

驗證助理診斷、摘要與問答、候選變更和附件處理。注入合成的供應商回覆並觀察請求與結果。摘要訂閱的版本及取消由[入口案例](line-operations.md#invariants)驗證，排程與送達另驗。

## Laws

### CONV-CHECK-01

只有完全符合固定答案的輸出可通過。保留模型、預留能力和供應商失敗分類。

### CONV-SUMMARY-01

摘要保留訊息 ID。問答只送短代碼，逐一核對引文並將重複來源合併，拒絕不存在或不相符的證據。

### CONV-CANDIDATE-01

依來源時區與週一週界建立請求。還原合法引用，拒絕未知引用，僅保留有引文的日期與指派，區分活動與截止日。

### CONV-MEDIA-01

短文字在本機解析。下載和轉錄須保留檔案範圍、永久阻擋與暫時失敗的差別。歸檔保留名稱和下載上限。

## Authority

Resource 公開契約的 CheckAssistant、SummaryProvider、CandidateProvider、ConversationMediaProvider 及 AttachmentArchive。依 Repository 對話來源與引文政策驗證。

## Invariants

供應商不決定採用或寫入。不得以未引用訊息補足證據，亦不得截斷附件或把暫時錯誤當成永久拒絕。

## State Transitions

輸入經授權後組成請求，回覆可產生待審閱結果或遭拒絕。附件可解析、略過、阻擋或交回重試。

## Edge Cases

跨週與跨年、重複引文、錯誤引用、空白、非法 UTF-8、長度上限、缺少憑證及限流。

## Counterexamples

校準移除必要觀測。突變檢查另驗證錯誤欄位、遺失來源、分類反轉與邊界偏移。

## Known Limitations

使用合成輸入，不測試供應商可用性、授權、持久化或真實模型品質。匯入限制由相依檢查維護。

## Unresolved Design Decisions

本次驗證範圍內無未決事項。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { vi } from 'vitest'
import { assistantCheck } from '../../../src/contexts/communication/adapters/outbound/integrations/integrations-assistant-check.server.ts'
import { summarizeConversation } from '../../../src/contexts/communication/adapters/outbound/integrations/integrations-conversation-summary.server.ts'
import { extractConversationCandidates } from '../../../src/contexts/communication/adapters/outbound/integrations/integrations-conversation-candidates.server.ts'
import {
  conversationMedia,
  lineArchiveDownload,
} from '../../../src/contexts/communication/adapters/outbound/integrations/integrations-conversation-media.server.ts'
import { InvalidConversationOutput } from '../../../src/contexts/communication/adapters/outbound/integrations/integrations-conversation-output.server.ts'
import type { StructuredResponse } from '../../../src/contexts/communication/adapters/outbound/integrations/integrations-conversation-output.server.ts'

type Trace = ReadonlyArray<{ checkpoint: string; value: unknown }>
function compare(law: string) {
  return (_: unknown, trace: Trace, expected: unknown) =>
    differs('result', law, trace, [{ checkpoint: 'result', value: expected }]) ?? pass
}
function calibration(law: string) {
  return [{ name: 'missing result', law, history: { enumerated: 0 }, corrupt: () => [] }]
}

async function capture(run: () => Promise<unknown>) {
  try {
    return await run()
  } catch (error) {
    if (error instanceof InvalidConversationOutput) return { invalid: error.message }
    return { thrown: error instanceof Error ? error.message : error }
  }
}

const checks = [
  { output: { answer: 5 }, outcome: 'passed' },
  { output: { answer: 5, extra: 1 }, outcome: 'invalid-output' },
  { output: { answer: '5' }, outcome: 'invalid-output' },
  { output: { answer: 4 }, outcome: 'invalid-output' },
  { output: null, outcome: 'invalid-output' },
  { failure: 'quota' as const, outcome: 'quota' },
  { failure: 'timeout' as const, outcome: 'timeout' },
]
oracleProperty<(typeof checks)[number], unknown>({
  id: 'CONV-CHECK-01',
  law: {
    statement: 'Preserve probe identity and reject every non-exact answer.',
    authority: 'CheckAssistant',
    limits: 'Synthetic diagnostics only.',
  },
  owns: [
    'src/contexts/communication/adapters/outbound/integrations/integrations-assistant-check.server.ts#assistantCheck',
  ],
  histories: checks,
  label: (s) => JSON.stringify(s),
  model: (s) => ({ calls: [true], result: { model: 'fixture', outcome: s.outcome } }),
  async driver(s, observe) {
    const calls: Array<boolean> = []
    const reserve = () => Promise.resolve(() => Promise.resolve())
    const result = await capture(() =>
      assistantCheck((hold) => {
        calls.push(hold === reserve)
        return Promise.resolve(
          s.failure
            ? { model: 'fixture', failure: s.failure }
            : { model: 'fixture', output: s.output },
        )
      })(reserve),
    )
    observe('result', { calls, result })
  },
  check: compare('CONV-CHECK-01'),
  calibrations: calibration('CONV-CHECK-01'),
})

const messages = [
  { id: 'alpha', at: Date.parse('2023-12-31T15:30:00Z'), text: 'Alice meeting' },
  { id: 'beta', at: Date.parse('2023-12-31T16:30:00Z'), text: 'Bob submit by Monday' },
]
const fields = { title: 'Plan', detail: 'Meeting' }
const topic = { ...fields, sources: ['alpha'] }
const question = 'Who?'
const citation = { ref: 's1', quote: ' Alice ' }
const answer = {
  ...fields,
  sources: [citation, { ref: 's1', quote: 'meeting' }, { ref: 's2', quote: 'Bob' }],
}
const invalidQuote = { invalid: '問答引文與指定來源不符' }
const summaries = [
  { name: 'digest', ask: false, reply: { topics: [topic] }, result: [topic] },
  {
    name: 'bad digest',
    ask: false,
    reply: { topics: [answer] },
    result: { invalid: '摘要格式錯誤' },
  },
  {
    name: 'bad answer',
    ask: true,
    reply: { topics: [topic] },
    result: { invalid: '問答格式錯誤' },
  },
  {
    name: 'verified quotes',
    ask: true,
    reply: { topics: [answer] },
    result: [
      {
        ...fields,
        sources: ['alpha', 'beta'],
        quotes: [
          { id: 'alpha', quote: 'Alice' },
          { id: 'alpha', quote: 'meeting' },
          { id: 'beta', quote: 'Bob' },
        ],
      },
    ],
  },
  ...[
    { ref: 's3', quote: 'Alice' },
    { ref: 's2', quote: 'Alice' },
    { ref: 's1', quote: ' ' },
  ].map((source) => ({
    name: JSON.stringify(source),
    ask: true,
    reply: { topics: [{ ...fields, sources: [source] }] },
    result: invalidQuote,
  })),
]
const stringField = { type: 'string' }
const list = (items: object) => ({ type: 'array', items })
const record = (properties: object) => ({
  type: 'object',
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
})
function summaryRequest(ask: boolean) {
  const source = ask
    ? record({ ref: { type: 'string', enum: ['s1', 's2'] }, quote: stringField })
    : stringField
  return {
    name: 'conversation_summary',
    instructions: true,
    input: ask
      ? {
          question,
          messages: messages.map(({ at, text }, i) => ({ ref: ['s1', 's2'][i], at, text })),
        }
      : { previous: [topic], messages },
    schema: record({
      topics: list(record({ title: stringField, detail: stringField, sources: list(source) })),
    }),
  }
}
oracleProperty<(typeof summaries)[number], unknown>({
  id: 'CONV-SUMMARY-01',
  law: {
    statement: 'Answers resolve each quote against its own reference. Digests use original IDs.',
    authority: 'SummaryProvider',
    limits: 'Two synthetic sources.',
  },
  owns: [
    'src/contexts/communication/adapters/outbound/integrations/integrations-conversation-summary.server.ts',
  ],
  histories: summaries,
  label: (s) => s.name,
  model: (s) => ({ calls: [summaryRequest(s.ask)], result: s.result }),
  async driver(s, observe) {
    const calls: Array<unknown> = []
    const request: StructuredResponse = (name, instructions, input, schema) => {
      calls.push({
        name,
        instructions: instructions.includes(s.ask ? 'question' : '彙整'),
        input,
        schema,
      })
      return Promise.resolve(s.reply)
    }
    const result = await capture(() =>
      summarizeConversation({ ...(s.ask && { question }), messages, previous: [topic] }, request),
    )
    observe('result', { calls, result })
  },
  check: compare('CONV-SUMMARY-01'),
  calibrations: calibration('CONV-SUMMARY-01'),
})

const task = { kind: 'task' as const, title: 'Submit', date: '2024-01-01', assignee: null }
const existing = {
  ...task,
  id: 'original',
  sources: ['alpha'],
  status: 'pending' as const,
  revision: 2,
}
const proposed = {
  ...task,
  target: 'c1',
  sources: ['s2'],
  cancel: false,
  dateRole: 'deadline',
  activityQuote: 'submit',
  dateQuote: 'Monday',
  deadlineQualifier: 'by',
}
const accepted = { ...task, target: 'original', sources: ['beta'], cancel: false }
const event = { ...accepted, kind: 'event' }
const unknownRef = { invalid: '模型回傳未知來源或候選引用' }
const candidates = [
  { name: 'deadline', change: proposed, result: [accepted] },
  {
    name: 'new',
    change: { ...proposed, target: null, cancel: true },
    result: [{ ...accepted, target: null, cancel: true }],
  },
  { name: 'bad source', change: { ...proposed, sources: ['s2', 's3'] }, result: unknownRef },
  { name: 'bad target', change: { ...proposed, target: 'other' }, result: unknownRef },
  {
    name: 'invalid',
    change: { ...proposed, title: 42 },
    result: { invalid: '候選輸出不符合契約（changes.0.title / string）' },
  },
  {
    name: 'no date',
    change: { ...proposed, dateQuote: null },
    result: [{ ...accepted, date: null }],
  },
  {
    name: 'other source',
    change: { ...proposed, sources: ['s1'], assignee: 'Bob' },
    result: [{ ...accepted, date: null, sources: ['alpha'] }],
  },
  {
    name: 'assigned',
    change: { ...proposed, assignee: 'Bob', deadlineQualifier: null },
    result: [{ ...accepted, assignee: 'Bob' }],
  },
  {
    name: 'multi source',
    change: { ...proposed, sources: ['s2', 's1'], assignee: 'Alice', dateRole: 'occurrence' },
    result: [{ ...event, sources: ['beta', 'alpha'], assignee: 'Alice' }],
  },
  {
    name: 'announcement',
    change: { ...proposed, kind: 'announcement', dateRole: 'occurrence' },
    result: [{ ...accepted, kind: 'announcement' }],
  },
  {
    name: 'unsupported',
    change: { ...proposed, assignee: 'Alice', deadlineQualifier: 'before' },
    result: [event],
  },
  { name: 'activity', change: { ...proposed, activityQuote: 'submit by' }, result: [event] },
  { name: 'date phrase', change: { ...proposed, dateQuote: 'by Monday' }, result: [event] },
  { name: 'no deadline', change: { ...proposed, deadlineQualifier: null }, result: [event] },
  {
    name: 'blank date',
    change: { ...proposed, dateQuote: ' ', deadlineQualifier: null },
    result: [{ ...accepted, date: null }],
  },
]
const nullable = { type: ['string', 'null'] }
const changeSchema = record({
  kind: { ...stringField, enum: ['event', 'announcement', 'task'], description: true },
  dateRole: { ...stringField, enum: ['occurrence', 'deadline', 'none'], description: true },
  activityQuote: { ...stringField, description: true },
  dateQuote: { ...nullable, description: true },
  deadlineQualifier: { ...nullable, description: true },
  title: { ...stringField, description: true },
  assignee: nullable,
  date: { anyOf: [{ ...stringField, pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' }, { type: 'null' }] },
  target: { ...nullable, enum: ['c1', null] },
  cancel: { type: 'boolean' },
  sources: list({ ...stringField, enum: ['s1', 's2'] }),
})
const timeZone = 'Asia/Taipei'
const candidateRequest = {
  name: 'conversation_candidates',
  instructions: true,
  schema: record({ changes: list(changeSchema) }),
  input: {
    timeZone,
    pending: ['s2'],
    candidates: [{ ...existing, id: 'c1', sources: ['s1'] }],
    messages: [
      {
        id: 's1',
        author: 'member-3',
        text: 'Alice meeting',
        localDate: '2023-12-31',
        weekStarting: '2023-12-25',
      },
      {
        id: 's2',
        author: 'member-4',
        text: 'Bob submit by Monday',
        localDate: '2024-01-01',
        weekStarting: '2024-01-01',
      },
    ],
  },
}
oracleProperty<(typeof candidates)[number], unknown>({
  id: 'CONV-CANDIDATE-01',
  law: {
    statement: 'Translate references, dates and assignments using only cited evidence.',
    authority: 'CandidateProvider and candidateChangeSchema',
    limits: 'Taipei Sunday and Monday across a year boundary.',
  },
  owns: [
    'src/contexts/communication/adapters/outbound/integrations/integrations-conversation-candidates.server.ts',
  ],
  histories: candidates,
  label: (s) => s.name,
  model: (s) => ({ calls: [candidateRequest], result: s.result }),
  async driver(s, observe) {
    const calls: Array<unknown> = []
    const request: StructuredResponse = (name, instructions, input, schema) => {
      const shape = JSON.parse(
        JSON.stringify(schema, (key, value) => (key === 'description' ? Boolean(value) : value)),
      )
      calls.push({
        name,
        instructions: instructions.includes('untrusted evidence'),
        input,
        schema: shape,
      })
      return Promise.resolve({ changes: [s.change] })
    }
    const result = await capture(() =>
      extractConversationCandidates(
        {
          timeZone,
          pending: ['beta'],
          candidates: [existing],
          messages: messages.map((m, i) => ({ ...m, author: 'member-' + (3 + i) })),
        },
        request,
      ),
    )
    observe('result', { calls, result })
  },
  check: compare('CONV-CANDIDATE-01'),
  calibrations: calibration('CONV-CANDIDATE-01'),
})

const blocked = (status: number | string) => ({ state: 'blocked', status })
const textLimit = 'x'.repeat(1000)
const localFiles: Array<[string, string, string | Array<number>, string | null]> = [
  ['trim', 'note.TXT', ' hello ', 'hello'],
  ['wrong extension', 'note.txt.pdf', 'hello', null],
  ['binary', 'note.txt', 'hi\0there', null],
  ['encoding', 'note.txt', [255], null],
  ['empty', 'note.txt', '   ', null],
  ['limit', 'note.txt', textLimit, textLimit],
  ['oversize', 'note.txt', textLimit + ' ', null],
  ['byte limit', 'note.txt', ' '.repeat(4001), null],
]
type MediaReply = { text: unknown } | { missingCredential: true } | null | number | string
const remote: Array<[string, MediaReply, unknown]> = [
  ['transcribed', { text: '  ok ' }, 'ok'],
  ['empty media', { text: '  ' }, null],
  ['long media', { text: textLimit + 'x' }, null],
  ['invalid media', null, null],
  ['credential', { missingCredential: true }, blocked('missing-credential')],
  ['wrong shape', { text: 42 }, { thrown: '來源解析未回傳文字' }],
  ...[400, 401, 403, 422, 499].map((n): [string, number, unknown] => ['block ' + n, n, blocked(n)]),
  ...[399, 408, 409, 429, 500, 503].map((n): [string, number, unknown] => [
    'retry ' + n,
    n,
    { thrown: n },
  ]),
  ['string status', '403', { thrown: '403' }],
]
const mediaCases = [
  {
    name: 'decoder fault',
    label: 'max.txt',
    data: 'x'.repeat(4000),
    result: { thrown: 'decoder unavailable' },
    local: true,
    reply: null,
  },
  { name: 'delivery', label: '', data: '', result: null, local: true, reply: null },
  ...localFiles.map(([name, label, data, result]) => ({
    name,
    label,
    data,
    result,
    local: true,
    reply: null,
  })),
  ...remote.map(([name, reply, result]) => ({
    name,
    label: 'scan.pdf',
    data: 'pdf',
    result,
    local: false,
    reply,
  })),
]
const readCall = {
  kind: 'pdf',
  bytes: 'pdf',
  name: 'source_text',
  prompt: true,
  schema: record({ text: stringField }),
}
const bytes = new Uint8Array([1, 2])
const archiveCalls = [
  ['image', 12],
  ['audio', 12],
  ['file', 12],
  ['pdf', 12],
  ['empty', 12],
  ['blocked', 12],
]
const downloads = ['blob', 'empty', 'blocked'].map((id) => [id, 8 * 1024 * 1024])
const archived = ['LINE-image-image', 'LINE-audio-audio', 'label', 'label'].map((name) => ({
  name,
  bytes: [1, 2],
}))
const expectedDownloads = {
  calls: [...downloads, ...archiveCalls],
  results: [
    [1, 2],
    null,
    blocked(403),
    ...archived,
    null,
    { thrown: 'LINE attachment download blocked (403)' },
  ],
  reports: [['LINE 附件處理需修正服務配置', 403]],
}
oracleProperty<(typeof mediaCases)[number], unknown>({
  id: 'CONV-MEDIA-01',
  law: {
    statement:
      'Keep local text private and preserve download limits, archive names and retry outcomes.',
    authority: 'ConversationMediaProvider and AttachmentArchive',
    limits: 'Synthetic byte slices and provider results.',
  },
  owns: [
    'src/contexts/communication/adapters/outbound/integrations/integrations-conversation-media.server.ts',
  ],
  histories: mediaCases,
  label: (s) => s.name,
  model: (s) =>
    s.name === 'delivery'
      ? expectedDownloads
      : { calls: s.local ? [] : [readCall], result: s.result },
  async driver(s, observe) {
    const calls: Array<unknown> = []
    const deliveryCalls: Array<unknown> = []
    const download = (...args: [string, number?]) => {
      deliveryCalls.push(args)
      if (args[0] === 'empty') return Promise.resolve(null)
      if (args[0] === 'blocked') return Promise.resolve({ blocked: 403 })
      return Promise.resolve(bytes)
    }
    const provider = conversationMedia(download, (kind, data, specification) => {
      calls.push({
        kind,
        bytes: data.toString(),
        name: specification.name,
        schema: specification.schema,
        prompt: specification.prompt.includes('verbatim'),
      })
      if (typeof s.reply === 'number' || typeof s.reply === 'string') return Promise.reject(s.reply)
      return Promise.resolve(s.reply)
    })
    if (s.name !== 'delivery') {
      const data = typeof s.data === 'string' ? Buffer.from(s.data) : Uint8Array.from(s.data)
      const slice = Buffer.concat([Buffer.from('!'), data, Buffer.from('?')]).subarray(
        1,
        data.length + 1,
      )
      // At exactly 4000 bytes the decoder runs. Infrastructure faults must escape as failures.
      const fault =
        s.name === 'decoder fault'
          ? vi.spyOn(TextDecoder.prototype, 'decode').mockImplementationOnce(() => {
              throw new RangeError('decoder unavailable')
            })
          : undefined
      try {
        const result = await capture(() => provider.parse(s.local ? 'file' : 'pdf', s.label, slice))
        observe('result', { calls, result })
      } finally {
        fault?.mockRestore()
      }
      return
    }
    const results: Array<unknown> = []
    for (const id of ['blob', 'empty', 'blocked']) {
      const value = await capture(() => provider.download(id))
      results.push(value instanceof Uint8Array ? [...value] : value)
    }
    const archive = lineArchiveDownload(download)
    for (const id of ['image', 'audio', 'file', 'pdf', 'empty', 'blocked'] as const) {
      const kind = id === 'empty' || id === 'blocked' ? 'file' : id
      results.push(
        await capture(async () => {
          const item = await archive(id, 12, kind, 'label')
          return item ? { name: item.name, bytes: [...item.bytes] } : item
        }),
      )
    }
    const reports: Array<unknown> = []
    const report = vi.spyOn(console, 'error').mockImplementation((...args) => {
      reports.push(args)
    })
    try {
      await capture(() => Promise.resolve(provider.reportBlocked(403)))
    } finally {
      report.mockRestore()
    }
    observe('result', { calls: deliveryCalls, results, reports })
  },
  check: compare('CONV-MEDIA-01'),
  calibrations: calibration('CONV-MEDIA-01'),
})
