/*
# 個人資料變更路由

## Purpose

確保個人資料更新只作用於目前主體及指定欄位。

## Scope

個人檔更名的輸入、回應及與狀態設定、移除之間的寫入隔離。

## Laws

### SOCIAL-PROFILE-01

每次請求只能呼叫指定主體與動作的寫入埠。名稱更新必須依實際儲存結果回覆，不可附帶狀態或刪除寫入。

## Authority

[Social Profile](../../../src/contexts/engagement/social/model.md)

## Invariants

跨主體狀態命令不寫入。不存在的個人檔不會得到更新成功的回應。

## State Transitions

比較已存在、移除後再更新與切換主體的結果。

## Edge Cases

可選欄位缺少、拒絕刪除、狀態主體不符。

## Counterexamples

更名失敗卻回報成功或觸發刪除。

## Known Limitations

驗證用例與埠邊界，交易提交、外部清理及公開資料契約另驗。

## Unresolved Design Decisions

名稱與治理資料的長期分欄責任需另行審查。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { changeUserProfile } from '../../../src/contexts/engagement/social/application/commands/profile/change-user-profile.ts'

const id = 'SOCIAL-PROFILE-01'
const rename = { action: 'rename', name: 'Ada', bio: 'Author', details: { company: 'A' } } as const
const clear = { action: 'clear-status', expectedSubject: 'u' } as const
const set = {
  action: 'set-status',
  expectedSubject: 'u',
  message: 'Away',
  emoji: '',
  busy: true,
  organizationId: null,
  expiration: 'never',
} as const
const ok = { status: 'ok' } as const
const histories: Array<{
  name: string
  input: Parameters<typeof changeUserProfile>[1]
  exists: boolean
  expected: unknown
  calls: Array<unknown>
}> = [
  {
    name: 'gone',
    input: rename,
    exists: false,
    expected: { status: 'not-found' },
    calls: [['rename', 'u', 'Ada', 'Author', { company: 'A' }]],
  },
  {
    name: 'edit',
    input: rename,
    exists: true,
    expected: { status: 'ok', user: { id: 'u', name: 'Ada' } },
    calls: [['rename', 'u', 'Ada', 'Author', { company: 'A' }]],
  },
  {
    name: 'minimal',
    input: { action: 'rename', name: 'Kai' },
    exists: true,
    expected: { status: 'ok', user: { id: 'u', name: 'Kai' } },
    calls: [['rename', 'u', 'Kai', undefined, undefined]],
  },
  {
    name: 'remove',
    input: { action: 'delete' },
    exists: true,
    expected: ok,
    calls: [['remove', 'u']],
  },
  {
    name: 'blocked',
    input: { action: 'delete' },
    exists: false,
    expected: { status: 'conflict' },
    calls: [['remove', 'u']],
  },
  { name: 'clear', input: clear, exists: true, expected: ok, calls: [['status', 'u', clear]] },
  { name: 'set', input: set, exists: true, expected: ok, calls: [['status', 'u', set]] },
  {
    name: 'foreign',
    input: { ...clear, expectedSubject: 'v' },
    exists: true,
    expected: { status: 'forbidden' },
    calls: [],
  },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement: '更名只交給當前主體的更名埠，且回應符合實際寫入結果。',
    authority: 'Social Profile',
    limits: '不驗證持久化與上游請求驗證。',
  },
  owns: [
    'src/contexts/engagement/social/application/commands/profile/change-user-profile.ts#changeUserProfile',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => [h.expected, h.calls],
  async driver(h, observe) {
    const calls: Array<unknown> = []
    const result = await changeUserProfile('u', structuredClone(h.input), {
      rename(...args) {
        calls.push(['rename', ...args])
        return Promise.resolve(h.exists)
      },
      status(...args) {
        calls.push(['status', ...args])
        return Promise.resolve({ status: 'ok' as const })
      },
      remove(...args) {
        calls.push(['remove', ...args])
        return Promise.resolve(h.exists)
      },
    })
    observe('edit', [result, calls])
  },
  check: (_, trace, expected) =>
    differs('edit', id, trace, [{ checkpoint: 'edit', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'missing profile acknowledged',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [
        {
          checkpoint: 'edit',
          value: [{ status: 'ok', user: { id: 'u', name: 'Ada' } }, histories[0].calls],
        },
      ],
    },
  ],
})
