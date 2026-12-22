/*
# Google 台灣假日匯入

## Purpose

只接收指定公開日曆的完整單日事件。

```ts
decodeTaiwanCalendar(invalidCalendar) // → entire input rejected when an event spans multiple days
```

## Scope

Google iCal 台灣繁體中文格式的純解碼。

## Laws

### GOOGLE-CALENDAR-01

完整保留事件識別、日期、標題與分類原文。破損、未確認、重複欄位或非單日事件使整份輸入失效。

## Authority

Google 台灣公開日曆與 Resource Human 的日曆資料契約。

## Invariants

不從截斷或空白回應推定無假日。

## State Transitions

每份輸入獨立解析，不沿用上次結果。

## Edge Cases

折行、空白名稱、錯誤閏日、跨年與循環事件。

## Counterexamples

有效事件後出現未結束的事件，整份都不得採用。

## Known Limitations

不驗證網路狀態或 Google 公告的法律效力。

## Unresolved Design Decisions

外部版本持久化另行決定。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { decodeTaiwanCalendar } from '../../../src/infrastructure/integrations/google-calendar/google-calendar-taiwan.protocol.ts'

const head = 'BEGIN:VCALENDAR\nX-WR-CALNAME:台灣的節慶假日\n'
const end = 'END:VCALENDAR'
const body =
  'BEGIN:VEVENT\nUID:a\nDTSTART;VALUE=DATE:20261231\nDTEND;VALUE=DATE:20270101\nDESCRIPTION:國定假日\nSTATUS:CONFIRMED\nSUMMARY:sample\nEND:VEVENT\n'
const full = head + body + end
const row = { id: 'a', date: '2026-12-31', name: 'sample', description: '國定假日' }
const invalid = [
  head + end,
  full.slice(1),
  full.slice(0, -1),
  full.replace('台灣', '日本'),
  head + body + 'BEGIN:VEVENT\n' + end,
  head + body + 'END:VEVENT\n' + end,
  head + 'UNKNOWN:1\n' + body + end,
  ...['BEGIN:VEVENT', 'UID:b', 'RRULE:FREQ=YEARLY', 'BEGIN:VALARM', 'no colon', ':bad'].map(
    (line) => head + body.replace('UID:a', line + '\nUID:a') + end,
  ),
  ...[
    'UID:a',
    'SUMMARY:sample',
    'DESCRIPTION:國定假日',
    'STATUS:CONFIRMED',
    'DTSTART;VALUE=DATE:20261231',
    'DTEND;VALUE=DATE:20270101',
  ].map((line) => full.replace(line + '\n', '')),
  ...['UID:', 'SUMMARY:'].map((key) =>
    full.replace(key + (key === 'UID:' ? 'a' : 'sample'), key + ' '),
  ),
  ...['20260229', '202612310', 'invalid'].map((value) => full.replace('20261231', value)),
  full.replace('20270101', '20270102'),
  full.replace('CONFIRMED', 'CANCELLED'),
]
const histories = [
  { text: full, expected: [row] },
  { text: full.replace('UID:a', 'Z:metadata\nUID:a'), expected: [row] },
  { text: full.replace('sample', 'sam\r\n ple'), expected: [row] },
  {
    text: head + body + body.replace('UID:a', 'UID:b') + end,
    expected: [row, { ...row, id: 'b' }],
  },
  ...invalid.map((text) => ({ text, expected: null })),
]
const id = 'GOOGLE-CALENDAR-01'
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement: 'Only complete single-day holiday feeds produce events.',
    authority: 'Google Taiwan calendar',
    limits: 'Synthetic ICS records.',
  },
  owns: [
    'src/infrastructure/integrations/google-calendar/google-calendar-taiwan.protocol.ts#decodeTaiwanCalendar',
    'src/infrastructure/integrations/google-calendar/google-calendar-taiwan.protocol.ts#day',
  ],
  histories,
  label: (s) => String(histories.findIndex((x) => x.text === s.text)),
  model: (s) => s.expected,
  driver(s, observe) {
    let value: unknown
    try {
      value = decodeTaiwanCalendar(s.text) ?? null
    } catch {
      value = 'unexpected throw'
    }
    observe('result', value)
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [{ name: 'lost events', law: id, history: { enumerated: 0 }, corrupt: () => [] }],
})
