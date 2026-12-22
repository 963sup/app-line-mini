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
