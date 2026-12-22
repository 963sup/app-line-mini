# Organization membership disclosure

## Purpose

Protect private membership and prevent delegated publication.

```ts
changeDisclosure(...staleRevisionWrite) // → no change
disclosedRoster(...unauthorizedRead) // → no unauthorized roster
retainedPublicMembers(...removedMember) // → excludes the removed member
```

## Scope

Direct roster, team disclosure and versioned visibility choices.

## Laws

### ORG-DISCLOSE-01

Only a current member can change their own organization disclosure at the observed revision. Removal clears disclosure. Readers see only their authorized roster.

## Authority

[Organization membership](../../../docs/domain/organization.model.md#model).

## Invariants

Public markers never extend the direct roster. A maintainer may see a team without assigning roles.

## State Transitions

Publishing and hiding replace the disclosure set. Removal prunes it in the same roster change. Denied and stale choices return no patch.

## Edge Cases

Expired assignments, foreign teams, no disclosure choice, enterprise accounts and exhausted revisions.

## Counterexamples

An owner publishes a different member.

## Known Limitations

This table checks policy snapshots. Runtime authentication and Firestore commits are separate obligations.

## Unresolved Design Decisions

No repair of historical team records is assumed.
