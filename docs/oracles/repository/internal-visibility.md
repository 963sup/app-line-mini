# Internal Repository visibility

## Purpose

Protect enterprise-only content access without expanding public disclosure.

```ts
effectiveRepositoryPermission(repository, 'u', account, qualification) // → Read for current qualified same-enterprise user, even with organization base None
effectiveRepositoryPermission(repository, 'u', account, undefined) // → no inherited Internal Read
transferRepositoryOwnership(repository, transfer) // → resets visibility
```

## Scope

Current IAM qualification and repository visibility transitions.

## Laws

### REPO-VIS-01

A qualified user in the same enterprise receives Read, not Write.

### REPO-VIS-02

Organization base permission None does not suppress Internal Read.

### REPO-VIS-03

Loss of enterprise qualification removes Internal Read but preserves independent grants.

### REPO-VIS-04

Internal access requires a current enterprise-affiliated organization owner.

### REPO-VIS-05

Internal visibility never publishes the public summary; transfer resets visibility.

## Authority

[GitHub Enterprise Cloud repository visibility](https://docs.github.com/en/enterprise-cloud@latest/repositories/creating-and-managing-repositories/about-repositories). Existing public-summary and transfer restrictions remain intentional adaptations.

## Invariants

No inferred management rights or anonymous content access.

## State Transitions

Qualification removal, affiliation changes, visibility changes and transfer.

## Edge Cases

Legacy visibility, base None, independent Write and foreign enterprise.

## Counterexamples

Qualified sibling organization member denied; stale affiliation grants access.

## Known Limitations

Domain snapshots only; transaction and transport evidence required separately.

## Unresolved Design Decisions

Managed users and enterprise policy are out of scope.
