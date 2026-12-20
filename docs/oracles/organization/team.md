# Team lifecycle and ancestry

## Purpose

Protect account-owned team identity and the integrity of an organization hierarchy.

## Scope

Authorized edits of one account snapshot. The application supplies creator and incarnation.

## Laws

### ORG-TEAM-01

A scoped team edit preserves unrelated teams, existing identity and roster. A new team starts with its creator. Deleting a parent removes its descendants. Nested teams cannot be hidden. Enterprise teams are visible.

### ORG-TEAM-02

Only a visible organization team may join a visible, local and acyclic lineage. Detachment needs a local child but no intact prior lineage.

## Authority

[Organization model](../../../src/contexts/governance/organization/model.md).

## Invariants

The owner, incarnation and team members survive edits. Invalid proposals return no replacement.

## State Transitions

Create, rename, publish, hide, move, detach and delete from explicit, independent snapshots.

## Edge Cases

Name changes with an omitted description, a duplicate ID, an alien owner, an invisible ancestor and a descendant as parent.

## Counterexamples

Leaving orphaned children or accepting a descendant as the new parent must fail calibration.

## Known Limitations

Authorization, revision checks and the external link guard lie outside these pure decisions.

## Unresolved Design Decisions

These cases do not prescribe a repair of historical team records.
