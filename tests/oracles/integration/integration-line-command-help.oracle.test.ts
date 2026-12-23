/*
# LINE 指令說明

## Purpose

使用者能在目前聊天室查閱適用指令。

```ts
privateCommandHelp(root) // → personal command help
groupCommandHelp('指令', false, capabilities) // → no group help without native mention
resolveGroupActions(query, inputs, ports) // → no actions with stale resource generation
processReply(inbox, reply, id, clock, permitted) // → no delivery when authorization has ended
canConsumeGroupLookup(false, '100', 101, 'bind') // → false
```

## Scope

私聊指令、群組事件分流及服務授權。來源資料由測試提供。

## Laws

### LINE-HELP-01

私聊「指令」回覆個人說明。群組僅在具有效權限、原生提及機器人且剩餘文字為「指令」時提供授權範圍內的說明。

### LINE-GROUP-01

群組僅「綁定」可在無權限時取得引導，其餘操作在授權前不得回覆、建立識別證明或呼叫業務服務。

### LINE-GROUP-02

有效時間、群組、在場狀態、資源世代與操作權限必須相符。出勤限指定儲存庫，對話另受政策限制。

### LINE-GROUP-03

送出前重驗群組出勤授權及憑證期限。已嘗試的投遞若無法確認，不得宣稱成功或未送達。

### LINE-GROUP-04

只接受開頭單次原生提及後的「綁定」。舊查詢證明不得換取綁定。相同或較早的事件不能重開已消耗的證明，離群使以前及同時的證明失效。

## Authority

LINE-GROUP-01、LINE-GROUP-02、LINE-GROUP-03、LINE-GROUP-04 依據群組綁定決策與 docs/design/line/SPEC.md。LINE-HELP-01 依據個人及群組指令需求與 src/contexts/communication/AGENTS.md 的入口限制。

## Invariants

同一訊息至多得到一份適用的說明，群組不顯示個人筆記操作。私訊分類按鈕只能送出對應的直接指令，註冊及個人操作交還原處理器，導覽不寫入。

## State Transitions

說明不建立業務工作，也不更改個人選群狀態。

## Edge Cases

未提及、其他聊天室及包含「指令」的完整問句。

## Counterexamples

校準以群組取得個人說明模擬錯誤分流。

## Known Limitations

不驗證 Firestore 查詢、LINE 網路交付與實際畫面。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { addressedEvent } from '../../../src/contexts/communication/adapters/inbound/line/line-payload.adapter.ts'
import {
  advancesGroupEvidence,
  canConsumeGroupLookup,
  hasRemainedPresentSinceLookup,
} from '../../../src/contexts/communication/domain/channel-group-binding-group-evidence.vo.ts'
import { handleSignedGroupIntents } from '../../../src/contexts/communication/adapters/inbound/line/line-group-events.adapter.ts'
import { registrationGuide } from '../../../src/contexts/governance/adapters/inbound/line/line-registration.server.ts'
import { resolveGroupActions } from '../../../src/contexts/communication/application/channel-resolve-group-actions.query.ts'
import type { GroupBinding } from '../../../src/contexts/communication/domain/channel-group-binding-resource-group.aggregate.ts'
import { vi } from 'vitest'
import { HTTPFetchError } from '@line/bot-sdk'
import {
  inlineLineReply,
  inlineTextReply,
  lineReply,
  processReply,
} from '../../../src/infrastructure/integrations/line/messaging/delivery/line-reply.server.ts'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  groupCommandHelp,
  privateCommandHelp,
  privateIntentRegistry,
} from '../../../src/contexts/communication/adapters/inbound/line/line-command-help.adapter.ts'
import type { GroupAction } from '../../../src/contexts/communication/contracts/channel-public.api.ts'
import { selectEvents } from '../../../src/infrastructure/integrations/line/messaging/events/line-events.protocol.ts'

const law = 'LINE-HELP-01'
const menus = {
  指令: ['註冊', '我的', '建立', '查詢', '出勤', '綁定', '設定'],
  我的: [
    '我擁有的',
    '我參與的',
    '我的群組',
    '我的筆記',
    '我的出勤',
    '我的待辦',
    '我的審批',
    '個人資料',
    '指令',
  ],
  建立: ['建立組織', '建立企業', '建立團隊', '建立專案', '建立儲存庫', '指令'],
  查詢: ['查詢組織', '查詢企業', '查詢儲存庫', '查詢專案', '查詢群組 ID', '搜尋', '指令'],
  出勤: ['簽到', '簽退', '休息', '移動', '取消移動', '請假', '補卡', '我的出勤', '指令'],
  綁定: ['綁定群組', '綁定專案', '綁定 Telegram', '指令'],
  設定: ['個人資料', '通知設定', '指令'],
  通知設定: [
    '開啟本人通知',
    '綁定 Telegram',
    '改用 Telegram 本人通知',
    '關閉本人通知',
    '解除 Telegram',
    '設定',
  ],
}
const privateRoutes = {
  我擁有的: '/home?line=owned',
  我參與的: '/home?line=participating',
  綁定專案: '/home?line=bind-project',
  建立企業: '/home?line=new-enterprise',
  查詢組織: '/home?line=organizations',
  查詢企業: '/home?line=enterprises',
  查詢儲存庫: '/home?line=repositories',
  查詢專案: '/browse/projects',
  我的待辦: '/tasks',
  個人資料: '/profile',
  簽到: '/quick/participation?action=check-in',
  簽退: '/quick/participation?action=check-out',
  移動: '/quick/participation?action=movement',
  取消移動: '/quick/participation?action=cancel-movement',
  休息: '/quick/participation?action=break',
  請假: '/quick/participation?action=leave',
  補卡: '/quick/participation?action=correction',
  我的出勤: '/quick/participation?action=history',
  我的審批: '/quick/participation?action=review',
}
const cases = [
  { type: 'conflict', text: '註冊', addressed: false, expected: ['rejected'] },
  { type: 'missing-user', text: '指令', addressed: false, expected: [] },

  { type: 'group', text: '指令', addressed: undefined, expected: [] },
  { type: 'group', text: '指令', addressed: true, expected: ['group'] },
  { type: 'group', text: '指令', addressed: false, expected: [] },
  { type: 'group', text: '指令是什麼？', addressed: true, expected: [] },
  ...Object.entries(privateRoutes).flatMap(([text, path]) =>
    ['user', 'group', 'room'].map((type) => ({
      type,
      text,
      addressed: false,
      expected: type === 'user' ? ['https://miniapp.line.me/example' + path] : [],
    })),
  ),

  ...Object.entries(menus).flatMap(([text, expected]) =>
    ['user', 'room', 'group'].map((type) => ({
      type,
      text,
      addressed: false,
      expected: type === 'user' ? expected : [],
    })),
  ),
  ...[
    '註冊',
    '我的群組',
    '我的筆記',
    '查詢群組 ID',
    '開啟本人通知',
    '關閉本人通知',
    '改用 Telegram 本人通知',
    '解除 Telegram',
    '綁定 Telegram',
    '建立未知',
    '建立 組織',
    '取消',
  ].map((text) => ({ type: 'user', text, addressed: false, expected: [] })),
  ...['建立組織', '建立團隊', '建立專案', '建立儲存庫', '建立組織團隊', '建立企業團隊'].map(
    (text) => ({ type: 'user', text, addressed: false, expected: [] }),
  ),
  { type: 'user', text: '其他', addressed: false, expected: [] },
  { type: 'room', text: '指令', addressed: true, expected: [] },
]
oracleProperty<(typeof cases)[number], unknown>({
  id: law,
  law: {
    statement: '僅在對應的聊天場景提供指令說明。',
    authority: 'LINE 個人及群組指令需求',
    limits: '不驗證外部交付。',
  },
  owns: [
    'src/contexts/communication/adapters/inbound/line/line-command-help.adapter.ts#managementEntries',
    'src/contexts/communication/adapters/inbound/line/line-command-help.adapter.ts#privateCommandHelp',
    'src/contexts/communication/adapters/inbound/line/line-command-help.adapter.ts#privateIntentRegistry',
    'src/contexts/communication/adapters/inbound/line/line-command-help.adapter.ts#menuReply',
    'src/contexts/communication/adapters/inbound/line/line-command-help.adapter.ts#groupCommandHelp',
  ],
  histories: cases,
  label: (s) => JSON.stringify(s),
  model: (s) => s.expected,
  driver({ type, text, addressed }, observe) {
    const event = {
      mode: 'active',
      type: 'message',
      source: type === 'missing-user' ? { type: 'user' } : { type, userId: 'U' + 'a'.repeat(32) },
      timestamp: 42,
      message: { type: 'text', text },
      webhookEventId: 'e',
      replyToken: 't',
    }
    try {
      const base = 'https://miniapp.line.me/example'
      const root = privateIntentRegistry(base, (action) => '/quick/participation?action=' + action)
      if (type === 'conflict') {
        try {
          privateCommandHelp({
            ...root,
            children: [...root.children, { text, reply: 'duplicate' }],
          })
          observe('result', ['accepted'])
        } catch (error) {
          observe('result', [
            error instanceof Error && error.message.includes(text) ? 'rejected' : 'wrong failure',
          ])
        }
        return
      }
      const entries = privateCommandHelp(root)
      const batch = selectEvents({ destination: 'bot', events: [event] }, entries)
      const replies: Array<string> = batch?.jobs.flatMap((job) => {
        const message = job.message
        if (job.inlineReply && message?.type === 'text')
          return [message.text.split('\n').at(-1) ?? 'invalid']
        if (!job.inlineReply || message?.type !== 'flex' || message.contents.type !== 'bubble')
          return ['invalid']
        const body = message.contents.body
        if (body?.type !== 'box' || body.layout !== 'vertical' || body.spacing !== 'sm')
          return ['invalid layout']
        const [title, hint, ...buttons] = body.contents
        if (
          title.type !== 'text' ||
          title.text !== text ||
          title.weight !== 'bold' ||
          title.size !== 'lg' ||
          hint.type !== 'text' ||
          !hint.text?.trim() ||
          !hint.wrap ||
          hint.size !== 'sm'
        )
          return ['missing instructions']
        const parent = text === '通知設定' ? '設定' : '指令'
        const targets = buttons.map((item) => {
          if (
            item.type !== 'button' ||
            item.height !== 'sm' ||
            item.action.type !== 'message' ||
            !item.action.text
          )
            return 'invalid button'
          const target = item.action.text
          return item.action.label === (target === parent ? '返回' + parent : target)
            ? target
            : 'mislabelled'
        })
        return message.altText === text + '｜' + targets.join('、')
          ? targets
          : ['invalid alternative']
      }) ?? ['invalid']
      if (type === 'group') {
        const help = groupCommandHelp(
          text,
          addressed,
          new Set([
            'attendance',
            'summary',
            'question',
            'recording',
            'report',
            'progress',
            'check',
            'accept',
            'deliver',
            'bindings',
            'unbind',
          ]),
        )
        if (help !== undefined)
          replies.push(
            help.includes('簽到') &&
              help.includes('請假') &&
              help.includes('本人出勤紀錄') &&
              help.includes('群組摘要') &&
              help.includes('開始記錄') &&
              help.includes('問答') &&
              [
                '綁定',
                '查詢綁定',
                '解除綁定',
                '填報進度',
                '查詢進度',
                '交付',
                '質檢',
                '驗收',
              ].every((keyword) => help.includes(keyword)) &&
              !help.includes('筆記')
              ? 'group'
              : 'invalid',
          )
      }
      observe('result', replies)
    } catch (error) {
      observe('result', { threw: error instanceof Error ? error.name : 'unknown' })
    }
  },
  check: (_, trace, expected) =>
    differs('result', law, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '個人選單誤導至另一個操作',
      law,
      history: { enumerated: cases.findIndex((s) => s.text === '建立' && s.type === 'user') },
      corrupt: () => [{ checkpoint: 'result', value: ['查詢組織'] }],
    },
    {
      name: '群組取得個人說明',
      law,
      history: { enumerated: 2 },
      corrupt: () => [{ checkpoint: 'result', value: ['user'] }],
    },
  ],
})

const gate = 'LINE-GROUP-01'
const histories: Array<{
  text: string
  addressed: boolean
  grants: Array<GroupAction>
  expected: Array<string>
  variant?: string
}> = [
  ...[
    'missingSource',
    'wrongRoom',
    'missingGroup',
    'badGroup',
    'invalidTime',
    'zero',
    'fraction',
    'inactive',
    'notMessage',
    'missingMessage',
    'notText',
    'badText',
    'noToken',
    'badToken',
    'badUser',
    'missingId',
    'longId',
    'emptyId',
  ].map((variant) => ({ variant, text: '綁定', addressed: true, grants: [], expected: [] })),
  { variant: 'leave', text: '綁定', addressed: true, grants: [], expected: ['leave'] },
  { variant: 'maxId', text: '綁定', addressed: true, grants: [], expected: ['identify', 'bind'] },
  {
    variant: 'guest',
    text: '綁定',
    addressed: true,
    grants: [],
    expected: ['identify', 'group-bind'],
  },
  {
    variant: 'denied',
    text: '開始記錄',
    addressed: true,
    grants: ['recording'],
    expected: ['recording'],
  },
  {
    variant: 'denied',
    text: '群組摘要',
    addressed: true,
    grants: ['summary'],
    expected: ['lookup', 'conversation'],
  },
  {
    variant: 'replay',
    text: '群組摘要',
    addressed: true,
    grants: ['summary'],
    expected: ['lookup'],
  },
  {
    variant: 'staged',
    text: '休息',
    addressed: true,
    grants: ['attendance'],
    expected: ['interaction', 'process'],
  },

  ...[
    '指令',
    '註冊',
    '開始記錄',
    '停止記錄',
    '群組摘要',
    '問答：會議',
    '今天如何',
    '簽到',
    '簽退',
    '休息',
    '移動',
    '取消移動',
    '請假',
    '出勤',
    '查詢綁定',
    '解除綁定',
    '填報進度',
    '查詢進度',
    '質檢',
    '驗收',
    '交付',
    '查詢群組 ID',
    '綁定專案',
    '綁定儲存庫',
    '建立儲存庫',
    '開啟本人通知',
    '關閉本人通知',
    '綁定 1',
  ].map((text) => ({ text, addressed: true, grants: [], expected: [] })),
  ...[
    '查詢群組 ID',
    '綁定專案',
    '建立儲存庫',
    '綁定儲存庫',
    '開啟本人通知',
    '關閉本人通知',
    '綁定 1',
    '出勤',
    '請假',
    '簽到',
    '群組摘要',
    '開始記錄',
  ].map((text) => ({ text, addressed: true, grants: ['question' as const], expected: [] })),
  {
    text: '開始記錄',
    addressed: true,
    grants: ['recording'],
    expected: ['recording', 'group-recording'],
  },
  {
    text: '停止記錄',
    addressed: true,
    grants: ['recording'],
    expected: ['recording', 'group-recording'],
  },
  { text: '出勤', addressed: true, grants: ['attendance'], expected: ['attendance-history'] },
  { text: '請假', addressed: true, grants: ['attendance'], expected: ['leave-application'] },
  {
    text: '群組摘要',
    addressed: true,
    grants: ['summary'],
    expected: ['lookup', 'conversation', 'conversation-summary'],
  },
  {
    text: '問答：會議',
    addressed: true,
    grants: ['question'],
    expected: ['lookup', 'conversation', 'conversation-summary'],
  },
  { text: '綁定', addressed: false, grants: [], expected: [] },
  { text: '綁定', addressed: true, grants: [], expected: ['identify', 'bind'] },
  { text: '交付', addressed: true, grants: ['report'], expected: [] },
  { text: '填報進度', addressed: true, grants: ['report'], expected: ['group-work-report'] },
  { text: '指令', addressed: true, grants: ['report'], expected: ['limited'] },
  { text: '簽到', addressed: true, grants: ['attendance'], expected: ['interaction'] },
  { text: '群組摘要', addressed: true, grants: ['question'], expected: [] },
  { text: '開始記錄', addressed: true, grants: ['summary'], expected: [] },
]
oracleProperty<(typeof histories)[number], unknown>({
  id: gate,
  law: {
    statement: '未綁定只接受原生提及綁定，其他命令逐項驗權，訪客無群組註冊提示。',
    authority: '群組服務資格決策',
    limits: '模擬權限來源與外部交付。',
  },
  owns: [
    'src/contexts/communication/adapters/inbound/line/line-group-events.adapter.ts#handleSignedGroupIntents',
  ],
  histories,
  label: (s) => JSON.stringify(s),
  model: (s) => s.expected,
  async driver({ text, addressed, grants, variant }, observe) {
    const calls: Array<string> = []
    const event = {
      mode: 'active',
      type: 'message',
      timestamp: 42,
      source: { type: 'group', groupId: 'C' + 'a'.repeat(32), userId: 'U' + 'b'.repeat(32) },
      addressedToBot: addressed,
      message: { type: 'text', text },
      webhookEventId: 'e',
      replyToken: 't',
    }
    const changes: Record<string, Record<string, unknown>> = {
      missingSource: { source: null },
      wrongRoom: { source: { ...event.source, type: 'room' } },
      missingGroup: { source: { ...event.source, groupId: undefined } },
      badGroup: { source: { ...event.source, groupId: 'x' } },
      invalidTime: { timestamp: NaN },
      zero: { timestamp: 0 },
      fraction: { timestamp: 1.5 },
      inactive: { mode: 'standby' },
      notMessage: { type: 'postback' },
      missingMessage: { message: null },
      notText: { message: { type: 'image', text } },
      badText: { message: { type: 'text', text: 42 } },
      noToken: { replyToken: '' },
      badToken: { replyToken: 1 },
      badUser: { source: { ...event.source, userId: 'x' } },
      missingId: { webhookEventId: 42 },
      longId: { webhookEventId: 'x'.repeat(129) },
      emptyId: { webhookEventId: '' },
      maxId: { webhookEventId: 'x'.repeat(128) },
      leave: { type: 'leave' },
    }
    const input = { ...event, ...changes[variant ?? ''] }
    let verified = false
    const verify = (bot: string) => {
      verified = bot === 'bot'
      return Promise.resolve()
    }
    try {
      const guide = registrationGuide({
        verify,
        registered: () => Promise.resolve(false),
        trial: () => false,
        prompt: () => {
          calls.push('prompt')
          return Promise.resolve()
        },
      })
      await guide('bot', input)
      await handleSignedGroupIntents(
        { destination: 'bot', events: [input] },
        {
          verify,
          miniApp: 'https://miniapp.line.me/app',
          leaveUrl: 'leave',
          historyUrl: 'history',
          access: (m) => {
            if (
              !verified ||
              m.eventId !== input.webhookEventId ||
              m.destination !== 'bot' ||
              m.replyToken !== 't' ||
              m.userId !== event.source.userId ||
              m.groupId !== event.source.groupId ||
              m.timestamp !== 42 ||
              m.text !== text
            )
              calls.push('invalid')
            return Promise.resolve(new Set(grants))
          },
          identify: (user, id, time) => {
            calls.push(
              verified && user === event.source.userId && id === event.source.groupId && time === 42
                ? 'identify'
                : 'invalid',
            )
            return Promise.resolve(variant !== 'guest')
          },
          leave: () => {
            calls.push('leave')
            return Promise.resolve()
          },
          interaction: () => {
            calls.push('interaction')
            return Promise.resolve(variant === 'staged' ? 'job' : undefined)
          },
          processReply: () => {
            calls.push('process')
            return Promise.resolve()
          },
          alreadyAccepted: () => {
            calls.push('lookup')
            return Promise.resolve(variant === 'replay')
          },
          conversation: () => {
            calls.push('conversation')
            return Promise.resolve(variant !== 'denied')
          },
          recording: (m, enabled) => {
            calls.push(
              m.userId === event.source.userId && enabled === (text === '開始記錄')
                ? 'recording'
                : 'invalid',
            )
            return Promise.resolve(variant === 'denied' ? 'denied' : 'ok')
          },
          reply: (token, body, op) => {
            if (
              token !== 't' ||
              !body ||
              (variant === 'guest' && body.includes(event.source.groupId))
            )
              calls.push('invalid')
            calls.push(
              body.includes('/home?line=bind&groupId=' + event.source.groupId)
                ? 'bind'
                : op === 'group-command-help' &&
                    body.includes('填報進度') &&
                    !/交付|簽到|問答|驗收|出勤|開始記錄|群組摘要/.test(body)
                  ? 'limited'
                  : op,
            )
            return Promise.resolve()
          },
        },
      )
    } catch {
      calls.push('threw')
    }
    observe('effects', calls)
  },
  check: (_, trace, expected) =>
    differs('effects', gate, trace, [{ checkpoint: 'effects', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '未授權回覆',
      law: gate,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'effects', value: ['reply'] }],
    },
  ],
})

const eligibility = 'LINE-GROUP-02'
const matrix = [
  ['absent', ''],
  ['disabled', ''],
  ['wrongGroup', ''],
  ['departed', ''],
  ['future', ''],
  ['badActivation', ''],
  ['badCapture', ''],
  ['inverted', ''],
  ['missingRevision', ''],
  ['transferred', ''],
  ['project', 'accept bindings check deliver progress report unbind'],
  ['projectGuest', ''],
  ['managed', 'bindings unbind'],
  ['read', 'progress'],
  ['writer', 'deliver progress report'],
  ['maintainer', 'check progress'],
  ['archived', 'progress'],
  ['unreadable', ''],
  ['attendance', 'attendance'],
  ['explicit', 'attendance'],
  ['otherTarget', ''],
  ['tooEarly', ''],
  ['notEligible', ''],
  ['owner', 'bindings question recording summary unbind'],
  ['member', 'question'],
  ['otherManager', 'bindings recording unbind'],
  ['stranger', ''],
] as const
oracleProperty<(typeof matrix)[number], unknown>({
  id: eligibility,
  law: {
    statement: '每個群組服務必須有同一筆有效綁定與當次來源授權。',
    authority: '群組綁定決策與 ADR-0002',
    limits: '用固定來源事實測試權限組合。',
  },
  owns: [
    'src/contexts/communication/application/channel-resolve-group-actions.query.ts#resolveGroupActions',
  ],
  histories: matrix,
  label: ([name]) => name,
  model: ([, expected]) => expected,
  async driver([name], observe) {
    const row: GroupBinding = {
      resource: { kind: name.startsWith('project') ? 'Project' : 'Repository', id: 'one' },
      ownerId: 'o',
      incarnation: '1',
      subject: 's',
      groupId: name === 'wrongGroup' ? 'other' : 'g',
      state: name === 'disabled' ? 'disabled' : 'active',
      revision: name === 'missingRevision' ? '' : 'v',
      capturedAt: name === 'badCapture' ? 1.5 : name === 'inverted' ? 43 : 42,
      activatedAt: name === 'badActivation' ? 42.5 : name === 'future' ? 43 : 42,
      capabilities: ['attendance', 'explicit', 'otherTarget', 'tooEarly', 'notEligible'].includes(
        name,
      )
        ? { 'check-in-out': name === 'tooEarly' ? 43 : 42 }
        : {},
    }
    const noManager = [
      'projectGuest',
      'read',
      'writer',
      'maintainer',
      'unreadable',
      'archived',
      'attendance',
      'explicit',
      'otherTarget',
      'tooEarly',
      'notEligible',
      'member',
      'stranger',
    ]
    const inputs = name === 'absent' ? [] : [row]
    try {
      const actual = await resolveGroupActions(
        {
          groupId: 'g',
          timestamp: 42,
          target: name === 'otherTarget' ? 'two' : name === 'explicit' ? 'one' : undefined,
        },
        inputs,
        {
          present: () => Promise.resolve(name !== 'departed'),
          managed: () =>
            Promise.resolve(
              noManager.includes(name)
                ? undefined
                : { ownerId: 'o', incarnation: name === 'transferred' ? '2' : '1' },
            ),
          work: () =>
            Promise.resolve(
              [
                'read',
                'writer',
                'maintainer',
                'archived',
                'unreadable',
                'transferred',
                'projectGuest',
              ].includes(name)
                ? {
                    ownerGeneration: name === 'transferred' ? 2 : 1,
                    ownerId: 'o',
                    canRead: name !== 'unreadable',
                    canWrite: name === 'writer' || name === 'archived',
                    canMaintain: name === 'maintainer',
                    canManageAccess: false,
                    archived: name === 'archived',
                  }
                : undefined,
            ),
          attendance: () => Promise.resolve(name !== 'notEligible'),
          conversation: () =>
            Promise.resolve(
              name === 'member'
                ? 'member'
                : name === 'owner'
                  ? 'owner'
                  : name === 'otherManager' || name === 'stranger'
                    ? 'manager-only'
                    : undefined,
            ),
        },
      )
      observe('grants', [...actual].sort().join(' '))
    } catch {
      observe('grants', 'threw')
    }
  },
  check: (_, trace, expected) =>
    differs('grants', eligibility, trace, [{ checkpoint: 'grants', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '無綁定取得出勤',
      law: eligibility,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'grants', value: 'attendance' }],
    },
  ],
})

const delivery = 'LINE-GROUP-03'
const attempts = [
  ['current', 'send sent'],
  ['empty', 'idle'],
  ['page', ''],
  ['noGuard', 'rejected'],
  ['expiredBefore', 'expired'],
  ['expiredRetry', 'unconfirmed'],
  ['invalid', 'send rejected warning'],
  ['invalidRetry', 'send unconfirmed warning'],
  ['network', 'send warning'],
  ['service', 'send warning'],
  ['inline', 'send'],
  ['inlineFailure', 'send warning'],
  ['revoked', 'rejected'],
  ['rebound', 'rejected'],
  ['previous', 'unconfirmed'],
  ['expired', 'expired'],
  ['private', 'send sent'],
] as const
oracleProperty<(typeof attempts)[number], unknown>({
  id: delivery,
  law: {
    statement: '群組延遲回覆須重驗，不得在撤權後送出。',
    authority: '群組服務資格與重播決策',
    limits: '以可控時鐘和授權來源替代外部服務。',
  },
  owns: [
    'src/infrastructure/integrations/line/messaging/delivery/line-reply.server.ts#processReply',
    'src/infrastructure/integrations/line/messaging/delivery/line-reply.server.ts#lineReply',
    'src/infrastructure/integrations/line/messaging/delivery/line-reply.server.ts#inlineLineReply',
    'src/infrastructure/integrations/line/messaging/delivery/line-reply.server.ts#inlineTextReply',
  ],
  histories: attempts,
  label: ([name]) => name,
  model: ([, expected]) => expected,
  async driver([name], observe) {
    const calls: Array<string> = []
    let now = name === 'expiredBefore' || name === 'expiredRetry' ? 5 : 1
    const scope = { userId: 'u', subject: 's', groupId: 'g', occurredAt: 1, revisions: ['first'] }
    const client = {
      replyMessage: async ({
        replyToken,
        messages,
      }: {
        replyToken: string
        messages: ReadonlyArray<{ type: string; text?: string }>
      }) => {
        await Promise.resolve()
        calls.push(
          replyToken === 't' &&
            messages.length === 1 &&
            messages[0].type === 'text' &&
            messages[0].text === 'body'
            ? 'send'
            : 'invalid',
        )
        if (name === 'invalid' || name === 'invalidRetry' || name === 'service')
          throw new HTTPFetchError('fixture', {
            status: name === 'service' ? 503 : 400,
            statusText: 'fixture',
            body: '',
            headers: new Headers(),
          })
        if (name === 'network' || name === 'inlineFailure') throw new Error('fixture')
      },
    }
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {
      calls.push('warning')
    })
    try {
      if (name === 'inline' || name === 'inlineFailure') {
        await inlineTextReply(inlineLineReply(() => client))('t', 'body', 'fixture')
      } else {
        const handled: unknown = await processReply(
          {
            claim: () =>
              Promise.resolve(
                name === 'empty'
                  ? undefined
                  : name === 'page'
                    ? null
                    : {
                        id: 'e',
                        token: 't',
                        available: 10,
                        sendBefore: 5,
                        message: { type: 'text', text: 'body' },
                        previouslyAttempted:
                          name === 'previous' || name === 'expiredRetry' || name === 'invalidRetry',
                        group: name === 'private' ? null : scope,
                      },
              ),
            finish: (_, state) => {
              calls.push(state)
              return Promise.resolve()
            },
          },
          lineReply(client),
          undefined,
          () => now,
          name === 'noGuard'
            ? undefined
            : (value) => {
                if (name === 'expiredBefore' || name === 'expiredRetry' || name === 'private')
                  calls.push('unexpected lookup')
                if (name === 'expired') now = 5
                return Promise.resolve(
                  name !== 'revoked' &&
                    name !== 'previous' &&
                    value.revisions.includes(name === 'rebound' ? 'next' : 'first'),
                )
              },
        )
        if (handled === false) calls.push('idle')
        else if (handled !== true) calls.push('invalid')
      }
    } catch {
      calls.push('threw')
    } finally {
      warn.mockRestore()
    }
    observe('delivery', calls.join(' '))
  },
  check: (_, trace, expected) =>
    differs('delivery', delivery, trace, [{ checkpoint: 'delivery', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '有效回覆遺失',
      law: delivery,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'delivery', value: '' }],
    },
  ],
})

const proofLaw = 'LINE-GROUP-04'
const evidenceCases = [
  ['@bot 綁定', [0], true, 'bind', false, 1, true],
  ['綁@bot定', [1], false, 'bind', false, 1, true],
  ['綁定 @bot', [3], false, 'bind', false, 1, true],
  ['@bot @bot 綁定', [0, 5], false, 'bind', false, 1, true],
  ['@bot 綁定專案', [0], false, undefined, undefined, 1, false],
  ['@bot 綁定', [], false, 'lookup', false, 1, false],
  ['@bot 綁定', [0], true, 'bind', true, 1, false],
  ['@bot 綁定', [0], true, 'bind', false, 600000, false],
  ['@bot 綁定', [0], true, 'bind', false, 599999, true],
  ['@bot 綁定', [0], true, 'bind', false, 0, true],
  ['@bot 綁定', [0], true, 'bind', false, -1, false],
  ['@bot 綁定', [0], true, 'bind', undefined, 1, false],
  ['@bot 綁定', [0], true, undefined, false, 1, false],
] as const
oracleProperty<(typeof evidenceCases)[number], unknown>({
  id: proofLaw,
  law: {
    statement: '單一開頭原生提及才能發起綁定，僅接受未使用且有效的綁定證明。',
    authority: '群組綁定決策',
    limits: '使用已驗簽的 LINE 事件及已依本人與群組定位的證明欄位。',
  },
  owns: [
    'src/contexts/communication/domain/channel-group-binding-group-evidence.vo.ts#advancesGroupEvidence',
    'src/contexts/communication/domain/channel-group-binding-group-evidence.vo.ts#canConsumeGroupLookup',
    'src/contexts/communication/domain/channel-group-binding-group-evidence.vo.ts#hasRemainedPresentSinceLookup',
  ],
  histories: evidenceCases,
  label: (s) => JSON.stringify(s),
  model: (s) => [
    s[2],
    s[6],
    false,
    [true, true, false, false],
    [true, true, false, false, false, false, false],
  ],
  driver([text, indices, , purpose, used, age], observe) {
    const event = addressedEvent({
      type: 'message',
      source: { type: 'group' },
      message: {
        type: 'text',
        text,
        mention: {
          mentionees: indices.map((index) => ({ type: 'user', isSelf: true, index, length: 4 })),
        },
      },
    })
    const message = event?.message
    const request =
      !!message && typeof message === 'object' && 'text' in message && message.text === '綁定'
    observe('proof', [
      request,
      canConsumeGroupLookup(used, 100, 100 + age, purpose),
      canConsumeGroupLookup(false, '100', 101, 'bind'),
      [undefined, 99, 100, 101].map((previous) => advancesGroupEvidence(previous, 100)),
      [
        ...[undefined, 99, 100, 101, null, -Infinity].map((departure) =>
          hasRemainedPresentSinceLookup(departure, 100),
        ),
        hasRemainedPresentSinceLookup(undefined, NaN),
      ],
    ])
  },
  check: (_, trace, expected) =>
    differs('proof', proofLaw, trace, [{ checkpoint: 'proof', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '遺失有效證明',
      law: proofLaw,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'proof', value: [true, false] }],
    },
  ],
})
