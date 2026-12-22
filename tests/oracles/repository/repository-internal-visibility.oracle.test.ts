/*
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
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import { effectiveRepositoryPermission } from '../../../src/contexts/collaboration/contracts/repository-permission.schema.ts'
import { transferRepositoryOwnership } from '../../../src/contexts/collaboration/domain/repository-governance.policy.ts'

const ownerId = 'organization:a'
const enterpriseId = 'enterprise:e'

// Keep the original 0..63 replay grammar (subject, direct write, detached,
// foreign owner and stale affiliation). Each law also explores those inputs
// with a distinct variation. The upper bit identifies a changed business fact.
const renewed = 64
const member = 128
const lostQualification = 256
const otherEnterprise = 512
const legacyPublicFlag = 1024

function histories(axis: number, name: string, sample = axis) {
  return {
    arbitrary: fc.oneof(fc.integer({ min: 0, max: 63 }), fc.integer({ min: axis, max: axis + 63 })),
    fixedSeeds: [42],
    runs: 100,
    fixed: [
      { name: 'qualified', history: 0 },
      { name: 'revoked', history: 3 },
      { name, history: sample },
      ...(axis === lostQualification
        ? [{ name: 'same subject lost enterprise without a grant', history: axis }]
        : []),
    ],
  }
}

// The enterprise contribution is read-only, independent of the base grant.
// A direct write survives loss of qualification. Neither grant publishes a summary.
function model(mask: number) {
  const invalid = 1 | 4 | 8 | 16 | lostQualification | otherEnterprise
  return {
    role: mask & 2 ? 'write' : mask & invalid ? 'none' : 'read',
    publicSummary: false,
    transferred: false,
  }
}

function driver(mask: number, observe: (checkpoint: string, value: unknown) => void) {
  const generation = mask & renewed ? 7 : 0
  const repository = {
    ownerGeneration: 0,
    governanceVersion: 0,
    accessVersion: 0,
    ownerId,
    archived: false,
    visibility: {
      visible: Boolean(mask & legacyPublicFlag),
      version: 1,
      kind: 'internal' as const,
      enterpriseId,
      affiliationVersion: generation,
    },
    directRoles: mask & 2 ? [{ uid: 'u', role: 'write' as const }] : [],
  }
  const account = {
    id: mask & 8 ? 'organization:foreign' : ownerId,
    members: mask & member ? ['u'] : [],
    directOwners: [],
    enterpriseId: mask & 4 ? null : mask & otherEnterprise ? 'enterprise:other' : enterpriseId,
    enterpriseAffiliationVersion: mask & 16 ? generation + 1 : generation,
    repositoryBasePermission: 'none' as const,
  }
  const qualification = {
    subject: mask & 1 ? 'other' : 'u',
    enterprises: new Set([mask & lostQualification ? 'enterprise:other' : enterpriseId]),
  }
  try {
    const permission = effectiveRepositoryPermission(repository, 'u', account, qualification)
    const moved = transferRepositoryOwnership(repository, {
      sourceOwnerId: ownerId,
      destinationOwnerId: 'organization:b',
    })
    observe('access', {
      role: permission.role ?? 'none',
      publicSummary: permission.publicSummary,
      transferred: moved?.visibility.visible ?? true,
    })
  } catch (error) {
    observe('access', { threw: error instanceof Error ? error.name : 'unknown' })
  }
}

function wrong(role: string, publicSummary = false, transferred = false) {
  return () => [{ checkpoint: 'access', value: { role, publicSummary, transferred } }]
}

oracleProperty<number, unknown>({
  id: 'REPO-VIS-01',
  law: {
    statement: 'Same enterprise read',
    authority:
      'https://docs.github.com/en/enterprise-cloud@latest/repositories/creating-and-managing-repositories/about-repositories',
    limits: 'Domain snapshots',
  },
  owns: [
    'src/contexts/governance/domain/iam-authorization-permission.policy.ts#resolveRepositoryRole',
  ],
  histories: histories(renewed, 'current nonzero generation'),
  model,
  driver,
  check: (_, trace, expected) =>
    differs('access', 'REPO-VIS-01', trace, [{ checkpoint: 'access', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'wrong read',
      law: 'REPO-VIS-01',
      history: { fixed: 'qualified' },
      corrupt: wrong('none'),
    },
    {
      name: 'enterprise reader granted write',
      law: 'REPO-VIS-01',
      history: { fixed: 'current nonzero generation' },
      corrupt: wrong('write'),
    },
  ],
})

oracleProperty<number, unknown>({
  id: 'REPO-VIS-02',
  law: {
    statement: 'Base none does not suppress read',
    authority:
      'https://docs.github.com/en/enterprise-cloud@latest/repositories/creating-and-managing-repositories/about-repositories',
    limits: 'Domain snapshots',
  },
  owns: [
    'src/contexts/governance/domain/iam-authorization-permission.policy.ts#resolveRepositoryRole',
  ],
  histories: histories(member, 'member with no base grant'),
  model,
  driver,
  check: (_, trace, expected) =>
    differs('access', 'REPO-VIS-02', trace, [{ checkpoint: 'access', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'wrong read',
      law: 'REPO-VIS-02',
      history: { fixed: 'qualified' },
      corrupt: wrong('none'),
    },
    {
      name: 'base none suppressed internal read',
      law: 'REPO-VIS-02',
      history: { fixed: 'member with no base grant' },
      corrupt: wrong('none'),
    },
  ],
})

oracleProperty<number, unknown>({
  id: 'REPO-VIS-03',
  law: {
    statement: 'Revocation preserves direct grants',
    authority:
      'https://docs.github.com/en/enterprise-cloud@latest/repositories/creating-and-managing-repositories/about-repositories',
    limits: 'Domain snapshots',
  },
  owns: [
    'src/contexts/governance/domain/iam-authorization-permission.policy.ts#resolveRepositoryRole',
  ],
  histories: histories(
    lostQualification,
    'same subject lost enterprise with direct grant',
    lostQualification | 2,
  ),
  model,
  driver,
  check: (_, trace, expected) =>
    differs('access', 'REPO-VIS-03', trace, [{ checkpoint: 'access', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'wrong read',
      law: 'REPO-VIS-03',
      history: { fixed: 'qualified' },
      corrupt: wrong('none'),
    },
    {
      name: 'revocation removed direct write',
      law: 'REPO-VIS-03',
      history: { fixed: 'same subject lost enterprise with direct grant' },
      corrupt: wrong('none'),
    },
    {
      name: 'loss of qualification retained read',
      law: 'REPO-VIS-03',
      history: { fixed: 'same subject lost enterprise without a grant' },
      corrupt: wrong('read'),
    },
  ],
})

oracleProperty<number, unknown>({
  id: 'REPO-VIS-04',
  law: {
    statement: 'Current affiliation required',
    authority:
      'https://docs.github.com/en/enterprise-cloud@latest/repositories/creating-and-managing-repositories/about-repositories',
    limits: 'Domain snapshots',
  },
  owns: [
    'src/contexts/governance/domain/iam-authorization-permission.policy.ts#resolveRepositoryRole',
  ],
  histories: histories(otherEnterprise, 'other owner enterprise'),
  model,
  driver,
  check: (_, trace, expected) =>
    differs('access', 'REPO-VIS-04', trace, [{ checkpoint: 'access', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'wrong read',
      law: 'REPO-VIS-04',
      history: { fixed: 'qualified' },
      corrupt: wrong('none'),
    },
    {
      name: 'foreign enterprise still admitted',
      law: 'REPO-VIS-04',
      history: { fixed: 'other owner enterprise' },
      corrupt: wrong('read'),
    },
  ],
})

oracleProperty<number, unknown>({
  id: 'REPO-VIS-05',
  law: {
    statement: 'Internal never publishes summary',
    authority:
      'https://docs.github.com/en/enterprise-cloud@latest/repositories/creating-and-managing-repositories/about-repositories',
    limits: 'Domain snapshots',
  },
  owns: [
    'src/contexts/collaboration/domain/repository-access.policy.ts#canReadPublicRepositorySummary',
    'src/contexts/governance/domain/iam-authorization-permission.policy.ts#resolveRepositoryRole',
  ],
  histories: histories(legacyPublicFlag, 'legacy visible flag'),
  model,
  driver,
  check: (_, trace, expected) =>
    differs('access', 'REPO-VIS-05', trace, [{ checkpoint: 'access', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'wrong read',
      law: 'REPO-VIS-05',
      history: { fixed: 'qualified' },
      corrupt: wrong('none'),
    },
    {
      name: 'internal summary was public',
      law: 'REPO-VIS-05',
      history: { fixed: 'legacy visible flag' },
      corrupt: wrong('read', true),
    },
    {
      name: 'transfer retained public visibility',
      law: 'REPO-VIS-05',
      history: { fixed: 'legacy visible flag' },
      corrupt: wrong('read', false, true),
    },
  ],
})
