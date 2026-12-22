# Team projections

## Purpose

Keep team visibility scoped to the requesting account without changing its stored roster.

```ts
validTeamRoster(scope, invalidHierarchy) // → invalid roster
disclosedTeams('u', snapshot) // → no disclosure to former account members
```

## Scope

Local team and enterprise-link disclosure, plus canonical roster validation.

## Laws

### ORG-TEAM-03

Disclose only to current account members. A correctly scoped team or enterprise link requires visibility, team membership or direct account ownership.

### ORG-TEAM-04

Reject invalid team identity, hierarchy and enterprise settings without changing the roster.

## Authority

[Organization model](../../../docs/domain/organization.model.md#model).

## Invariants

A stale owner and a foreign link confer no access. An invalid parent edge confers no visibility.

## State Transitions

Compare the same directory before and after owner and membership revocation. Reject invalid parents without changing stored rows.

## Edge Cases

Absent account, absent lists, mismatched grants, hidden parent or child, missing parent.

## Counterexamples

Revealing a revoked directory or preserving a missing parent fails calibration.

## Known Limitations

These observations do not verify a particular repository operation or durable write.

## Unresolved Design Decisions

None.
