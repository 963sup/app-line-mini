# Financial receipt reconciliation

## Purpose

Prevent a different movement from authorizing a budget refund.

```ts
matchesGrant(original, 'g', 0) // → false
matchesReversal(reversal, id, original) // → only a distinct, linked, equal-and-opposite reversal matches
```

## Scope

Named receipt projection and exact grant and compensation matching.

## Laws

### RES-RCP-01

A named source and intent must match. A positive integral grant is cancelled only by a different, equal and opposite linked reversal.

## Authority

Resource financial reconciliation, ADR-0011.

## Invariants

Never project an unrelated intent. Neither matching amount nor matching identity alone suffices.

## State Transitions

Observe immutable grant then proposed reversal. No account writes.

## Edge Cases

Wrong type, identity, source, delta, link, fraction and unsafe integer.

## Counterexamples

A second transaction with the right delta links to another grant.

## Known Limitations

Issuer, holder and caller checks precede this projection. Atomicity needs separate adapter tests.

## Unresolved Design Decisions

None for this comparison.
