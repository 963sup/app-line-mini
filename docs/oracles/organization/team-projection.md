# Team projections

## Purpose

Keep team visibility scoped to the requesting account without changing its stored roster.

## Scope

Local team and enterprise-link disclosure, plus compatible reads of legacy hierarchy edges.

## Laws

### ORG-TEAM-03

Disclose only to current account members. A correctly scoped team or enterprise link requires visibility, team membership or direct account ownership.

### ORG-TEAM-04

Read-time compatibility preserves roster facts and keeps parent edges only between two visible teams of the requested account.

## Authority

[Organization model](../../../src/contexts/governance/organization/model.md).

## Invariants

A stale owner and a foreign link confer no access. An invalid parent edge confers no visibility.

## State Transitions

Compare the same directory before and after owner and membership revocation. Detach invalid parents without changing stored rows.

## Edge Cases

Absent account, absent lists, mismatched grants, hidden parent or child, missing parent.

## Counterexamples

Revealing a revoked directory or preserving a missing parent fails calibration.

## Known Limitations

These observations do not verify a particular repository operation or durable write.

## Unresolved Design Decisions

No migration of legacy records is assumed.
