# Pinned work evidence

## Purpose
Prevent a revoked reference or a newer revision from supplying evidence for the original work.

## Scope
Explicit pinning and resolution of current source facts in the calling transaction.

## Laws
### RES-REF-01
A reference needs live authority and the exact source, scope, asset and revision. Return identity only. Missing or different evidence cannot validate the work.

## Authority
Resource Information fixed references and Repository issue evidence.

## Invariants
The original work and purpose must be present. The resolver asks for the pinned ID and uses the caller's attempt.

## State Transitions
Pin with permission, re-read a version, then validate an issue proof in an authorized transaction.

## Edge Cases
Whitespace, removed source, newer head, another scope, mismatched file, changed source kind.

## Counterexamples
The current head belongs to the correct file but is not the requested revision.

## Known Limitations
The Issue use case must supply a live scope. This does not prove actual Firestore lookup or storage availability.

## Unresolved Design Decisions
No replacement or restoration of missing evidence is implied.
