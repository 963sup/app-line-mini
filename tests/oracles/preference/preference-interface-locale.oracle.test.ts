/*
# Interface language

## Purpose

Protect the account preference across the ownership transfer.

```ts
canSetInterfaceLocale('a', 'b', 'en') // → false
canSetInterfaceLocale('a', 'a', 'en') // → true
canSetInterfaceLocale('a', 'a', 'zh') // → false
```

## Scope

canSetInterfaceLocale on immutable input snapshots.

## Laws

### PREF-LOCALE-01

Only the expected account may choose a supported presentation language.

## Authority

Preference domain, canSetInterfaceLocale decision and the account locale contract.

## Invariants

Reject the invalid example without changing the supplied facts.

## State Transitions

Compare each decision and its original inputs with the approved table.

## Edge Cases

Both languages, foreign subject and malformed values.

## Counterexamples

foreign account accepted.

## Known Limitations

Caller authentication and storage transactions are checked separately.

## Unresolved Design Decisions

None within this decision.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { canSetInterfaceLocale } from '../../../src/contexts/platform/domain/preference-localization-interface-locale.vo.ts'

const id = 'PREF-LOCALE-01'
const histories: Array<{
  name: string
  args: Parameters<typeof canSetInterfaceLocale>
  expected: unknown
}> = [
  { name: 'foreign', args: ['a', 'b', 'en'], expected: false },
  { name: 'English', args: ['a', 'a', 'en'], expected: true },
  { name: 'Chinese', args: ['b', 'b', 'zh-TW'], expected: true },
  { name: 'regional mismatch', args: ['a', 'a', 'zh'], expected: false },
  { name: 'absent', args: ['a', 'a', null], expected: false },
  { name: 'coercion', args: ['a', 'a', ['en']], expected: false },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement: 'Only the expected account may choose a supported presentation language.',
    authority: 'account preference contract',
    limits: 'Pure decision only.',
  },
  owns: [
    'src/contexts/platform/domain/preference-localization-interface-locale.vo.ts#canSetInterfaceLocale',
    'src/contexts/platform/domain/preference-localization-interface-locale.vo.ts#isInterfaceLocale',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => [h.expected, h.args],
  driver(h, observe) {
    const args = structuredClone(h.args)
    let result: unknown
    try {
      result = canSetInterfaceLocale(...args)
    } catch {
      result = 'unexpected exception'
    }
    observe('result', [result, args])
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'foreign account accepted',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'result', value: [true, histories[0].args] }],
    },
  ],
})
