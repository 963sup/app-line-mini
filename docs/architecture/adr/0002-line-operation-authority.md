# ADR-0002 Decision authority behind LINE operations

- Status: Clarification of [ADR-0001](0001-context-boundaries.md)
- Date: 2026-12-19
- Scope: Existing group settings, participation and digest contracts

## Context

A route can retain its original name after a transfer. Group membership, permission to collect messages and consent to receive a digest can change independently. One flag cannot authorize all three.

## Decision

Resolve authority by the fact that changes and the invariant that must survive a retry. Preserve public IDs and the HTTP compatibility path.

| Decision                       | Authority                                                                                                          | Evidence after replay                                              |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Group binding and capabilities | IAM checks the current ownership generation                                                                        | Repeating a setting produces no second change                      |
| Participation                  | Workforce decides pairing and replay. Repository supplies access and records Activity in the same transaction | One session transition and event per accepted intent               |
| Digest subscription            | Channel owns subscription version and schedule                                                         | A repeated command preserves the version. A stale change conflicts |

Repository.Content covers announcements. Resource.Information owns fixed file revisions. Neither grants message collection rights. See the [Domain Map](../../../src/contexts/domain-map.md) and [group boundary](../../design/line/group-responsibilities-and-acceptance.md).

## Alternatives

Ownership by route prefix would place subscription policy under a compatibility name. Centralizing all decisions in the LINE adapter would let other callers bypass source rules.

## Consequences and verification

Keep actor checks and source decisions independently observable. Run the [mapped cases](../../oracles/integration/line-operations.md#invariants) and contract inventory checks. In-memory replay cannot prove Firestore isolation or external delivery. This clarification changes no data keys, permissions or runtime behavior.
