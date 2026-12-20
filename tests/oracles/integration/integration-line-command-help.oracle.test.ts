/*
# LINE 指令說明

## Purpose

使用者能在目前聊天室查閱適用指令。

## Scope

私聊即時文字選擇與群組提及過濾後的說明辨識。

## Laws

### LINE-HELP-01

私聊「指令」回覆個人說明。群組僅在原生提及機器人且剩餘文字為「指令」時提供群組說明。

## Authority

LINE-HELP-01 依據個人及群組指令需求與 src/contexts/communication/AGENTS.md 的入口限制。

## Invariants

同一訊息至多得到一份適用的說明，群組不顯示個人筆記操作。

## State Transitions

說明不建立業務工作，也不更改個人選群狀態。

## Edge Cases

未提及、其他聊天室及包含「指令」的完整問句。

## Counterexamples

校準以群組取得個人說明模擬錯誤分流。

## Known Limitations

不驗證 LINE 網路交付與實際畫面。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  groupCommandHelp,
  managementEntries,
  privateCommandHelp,
} from '../../../src/contexts/communication/adapters/inbound/line/line-command-help.adapter.ts'
import { selectEvents } from '../../../src/infrastructure/integrations/line/messaging/events/line-events.protocol.ts'

const law = 'LINE-HELP-01'
const cases = [
  { type: 'group', text: '指令', addressed: undefined, expected: [] },
  { type: 'group', text: '指令', addressed: true, expected: ['group'] },
  { type: 'group', text: '指令', addressed: false, expected: [] },
  { type: 'group', text: '指令是什麼？', addressed: true, expected: [] },
  { type: 'user', text: '指令', addressed: false, expected: ['user'] },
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
    'src/contexts/communication/adapters/inbound/line/line-command-help.adapter.ts#groupCommandHelp',
  ],
  histories: cases,
  label: (s) => JSON.stringify(s),
  model: (s) => s.expected,
  driver({ type, text, addressed }, observe) {
    const event = {
      mode: 'active',
      type: 'message',
      source: { type, userId: 'u' },
      message: { type: 'text', text },
      webhookEventId: 'e',
      replyToken: 't',
    }
    try {
      const base = 'https://miniapp.line.me/example'
      const shortcuts: ReadonlyArray<{
        text: string
        inlineReply: boolean
        conversations: ReadonlyArray<string>
        publicReply: string
      }> = managementEntries(base)
      const expected = new Map([
        ['綁定專案', 'bind-project'],
        ['建立組織', 'new-organization'],
        ['建立企業', 'new-enterprise'],
        ['查詢組織', 'organizations'],
        ['查詢企業', 'enterprises'],
        ['建立企業團隊', 'enterprise-team'],
        ['建立組織團隊', 'organization-team'],
        ['建立儲存庫', 'new-repository'],
        ['查詢儲存庫', 'repositories'],
      ])
      const batch = selectEvents({ destination: 'bot', events: [event] }, [privateCommandHelp()])
      const replies: Array<string> = batch?.jobs.map((job) =>
        job.inlineReply &&
        job.message?.type === 'text' &&
        job.message.text.includes('我的群組') &&
        ['簽到', '簽退', '休息', '移動', '請假', '補卡', '出勤'].every(
          (keyword) => job.message?.type === 'text' && job.message.text.includes(keyword),
        ) &&
        shortcuts.length === expected.size &&
        [...expected].every(
          ([command, action]) =>
            job.message?.type === 'text' &&
            job.message.text.includes(command) &&
            shortcuts.some(
              (shortcut) =>
                shortcut.text === command &&
                shortcut.inlineReply &&
                shortcut.conversations.length === 1 &&
                shortcut.conversations[0] === 'user' &&
                shortcut.publicReply ===
                  '開啟 MINI App ' +
                    command +
                    (command === '建立企業' ? '，請先選擇符合資格的組織' : '') +
                    '\n' +
                    base +
                    '/home?line=' +
                    action,
            ),
        ) &&
        job.message.text.includes('我的筆記')
          ? 'user'
          : 'invalid',
      ) ?? ['invalid']
      if (type === 'group') {
        const help = groupCommandHelp(text, addressed)
        if (help !== undefined)
          replies.push(
            help.includes('簽到') &&
              help.includes('請假') &&
              help.includes('本人出勤紀錄') &&
              help.includes('群組摘要') &&
              [
                '查詢群組 ID',
                '綁定專案',
                '綁定儲存庫',
                '建立儲存庫',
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
      name: '群組取得個人說明',
      law,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'result', value: ['user'] }],
    },
  ],
})
