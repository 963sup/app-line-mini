/*
# Internal Repository visibility

## Purpose

Protect enterprise-only content access without expanding public disclosure.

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
import { effectiveRepositoryPermission } from '../../../src/contexts/collaboration/repository/contracts/repository-permission.ts'
import { transferRepositoryOwnership } from '../../../src/contexts/collaboration/repository/domain/repository/governance.ts'

const ownerId = 'organization:a'
const enterpriseId = 'enterprise:e'
oracleProperty<number, unknown>({
  id: 'REPO-VIS-01',
  law: {
    statement: 'Same enterprise read',
    authority:
      'https://docs.github.com/en/enterprise-cloud@latest/repositories/creating-and-managing-repositories/about-repositories',
    limits: 'Domain snapshots',
  },
  owns: ['src/contexts/governance/iam/domain/authorization/permission.ts#resolveRepositoryRole'],
  histories: {
    arbitrary: fc.integer({ min: 0, max: 63 }),
    fixedSeeds: [42],
    runs: 64,
    fixed: [
      { name: 'qualified', history: 0 },
      { name: 'revoked', history: 3 },
    ],
  },
  model(mask) {
    const eligible = !(mask & 1) && !(mask & 4) && !(mask & 8) && !(mask & 16)
    return {
      role: mask & 2 ? 'write' : eligible ? 'read' : 'none',
      publicSummary: false,
      transferred: false,
    }
  },
  driver(mask, observe) {
    const repository = {
      ownerId,
      archived: false,
      visibility: {
        visible: false,
        version: 1,
        kind: 'internal' as const,
        enterpriseId,
        affiliationVersion: 0,
      },
      directRoles: mask & 2 ? [{ uid: 'u', role: 'write' as const }] : [],
    }
    const account = {
      id: mask & 8 ? 'organization:foreign' : ownerId,
      members: [],
      directOwners: [],
      enterpriseId: mask & 4 ? null : enterpriseId,
      enterpriseAffiliationVersion: mask & 16 ? 1 : 0,
      repositoryBasePermission: 'none' as const,
    }
    const qualification = {
      subject: mask & 1 ? 'other' : 'u',
      enterprises: new Set([enterpriseId]),
    }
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
  },
  check: (_, trace, expected) =>
    differs('access', 'REPO-VIS-01', trace, [{ checkpoint: 'access', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'wrong read',
      law: 'REPO-VIS-01',
      history: { fixed: 'qualified' },
      corrupt() {
        return [
          {
            checkpoint: 'access',
            value: { role: 'none', publicSummary: false, transferred: false },
          },
        ]
      },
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
  owns: ['src/contexts/governance/iam/domain/authorization/permission.ts#resolveRepositoryRole'],
  histories: {
    arbitrary: fc.integer({ min: 0, max: 63 }),
    fixedSeeds: [42],
    runs: 64,
    fixed: [
      { name: 'qualified', history: 0 },
      { name: 'revoked', history: 3 },
    ],
  },
  model(mask) {
    const eligible = !(mask & 1) && !(mask & 4) && !(mask & 8) && !(mask & 16)
    return {
      role: mask & 2 ? 'write' : eligible ? 'read' : 'none',
      publicSummary: false,
      transferred: false,
    }
  },
  driver(mask, observe) {
    const repository = {
      ownerId,
      archived: false,
      visibility: {
        visible: false,
        version: 1,
        kind: 'internal' as const,
        enterpriseId,
        affiliationVersion: 0,
      },
      directRoles: mask & 2 ? [{ uid: 'u', role: 'write' as const }] : [],
    }
    const account = {
      id: mask & 8 ? 'organization:foreign' : ownerId,
      members: [],
      directOwners: [],
      enterpriseId: mask & 4 ? null : enterpriseId,
      enterpriseAffiliationVersion: mask & 16 ? 1 : 0,
      repositoryBasePermission: 'none' as const,
    }
    const qualification = {
      subject: mask & 1 ? 'other' : 'u',
      enterprises: new Set([enterpriseId]),
    }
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
  },
  check: (_, trace, expected) =>
    differs('access', 'REPO-VIS-02', trace, [{ checkpoint: 'access', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'wrong read',
      law: 'REPO-VIS-02',
      history: { fixed: 'qualified' },
      corrupt() {
        return [
          {
            checkpoint: 'access',
            value: { role: 'none', publicSummary: false, transferred: false },
          },
        ]
      },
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
  owns: ['src/contexts/governance/iam/domain/authorization/permission.ts#resolveRepositoryRole'],
  histories: {
    arbitrary: fc.integer({ min: 0, max: 63 }),
    fixedSeeds: [42],
    runs: 64,
    fixed: [
      { name: 'qualified', history: 0 },
      { name: 'revoked', history: 3 },
    ],
  },
  model(mask) {
    const eligible = !(mask & 1) && !(mask & 4) && !(mask & 8) && !(mask & 16)
    return {
      role: mask & 2 ? 'write' : eligible ? 'read' : 'none',
      publicSummary: false,
      transferred: false,
    }
  },
  driver(mask, observe) {
    const repository = {
      ownerId,
      archived: false,
      visibility: {
        visible: false,
        version: 1,
        kind: 'internal' as const,
        enterpriseId,
        affiliationVersion: 0,
      },
      directRoles: mask & 2 ? [{ uid: 'u', role: 'write' as const }] : [],
    }
    const account = {
      id: mask & 8 ? 'organization:foreign' : ownerId,
      members: [],
      directOwners: [],
      enterpriseId: mask & 4 ? null : enterpriseId,
      enterpriseAffiliationVersion: mask & 16 ? 1 : 0,
      repositoryBasePermission: 'none' as const,
    }
    const qualification = {
      subject: mask & 1 ? 'other' : 'u',
      enterprises: new Set([enterpriseId]),
    }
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
  },
  check: (_, trace, expected) =>
    differs('access', 'REPO-VIS-03', trace, [{ checkpoint: 'access', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'wrong read',
      law: 'REPO-VIS-03',
      history: { fixed: 'qualified' },
      corrupt() {
        return [
          {
            checkpoint: 'access',
            value: { role: 'none', publicSummary: false, transferred: false },
          },
        ]
      },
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
  owns: ['src/contexts/governance/iam/domain/authorization/permission.ts#resolveRepositoryRole'],
  histories: {
    arbitrary: fc.integer({ min: 0, max: 63 }),
    fixedSeeds: [42],
    runs: 64,
    fixed: [
      { name: 'qualified', history: 0 },
      { name: 'revoked', history: 3 },
    ],
  },
  model(mask) {
    const eligible = !(mask & 1) && !(mask & 4) && !(mask & 8) && !(mask & 16)
    return {
      role: mask & 2 ? 'write' : eligible ? 'read' : 'none',
      publicSummary: false,
      transferred: false,
    }
  },
  driver(mask, observe) {
    const repository = {
      ownerId,
      archived: false,
      visibility: {
        visible: false,
        version: 1,
        kind: 'internal' as const,
        enterpriseId,
        affiliationVersion: 0,
      },
      directRoles: mask & 2 ? [{ uid: 'u', role: 'write' as const }] : [],
    }
    const account = {
      id: mask & 8 ? 'organization:foreign' : ownerId,
      members: [],
      directOwners: [],
      enterpriseId: mask & 4 ? null : enterpriseId,
      enterpriseAffiliationVersion: mask & 16 ? 1 : 0,
      repositoryBasePermission: 'none' as const,
    }
    const qualification = {
      subject: mask & 1 ? 'other' : 'u',
      enterprises: new Set([enterpriseId]),
    }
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
  },
  check: (_, trace, expected) =>
    differs('access', 'REPO-VIS-04', trace, [{ checkpoint: 'access', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'wrong read',
      law: 'REPO-VIS-04',
      history: { fixed: 'qualified' },
      corrupt() {
        return [
          {
            checkpoint: 'access',
            value: { role: 'none', publicSummary: false, transferred: false },
          },
        ]
      },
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
  owns: ['src/contexts/governance/iam/domain/authorization/permission.ts#resolveRepositoryRole'],
  histories: {
    arbitrary: fc.integer({ min: 0, max: 63 }),
    fixedSeeds: [42],
    runs: 64,
    fixed: [
      { name: 'qualified', history: 0 },
      { name: 'revoked', history: 3 },
    ],
  },
  model(mask) {
    const eligible = !(mask & 1) && !(mask & 4) && !(mask & 8) && !(mask & 16)
    return {
      role: mask & 2 ? 'write' : eligible ? 'read' : 'none',
      publicSummary: false,
      transferred: false,
    }
  },
  driver(mask, observe) {
    const repository = {
      ownerId,
      archived: false,
      visibility: {
        visible: false,
        version: 1,
        kind: 'internal' as const,
        enterpriseId,
        affiliationVersion: 0,
      },
      directRoles: mask & 2 ? [{ uid: 'u', role: 'write' as const }] : [],
    }
    const account = {
      id: mask & 8 ? 'organization:foreign' : ownerId,
      members: [],
      directOwners: [],
      enterpriseId: mask & 4 ? null : enterpriseId,
      enterpriseAffiliationVersion: mask & 16 ? 1 : 0,
      repositoryBasePermission: 'none' as const,
    }
    const qualification = {
      subject: mask & 1 ? 'other' : 'u',
      enterprises: new Set([enterpriseId]),
    }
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
  },
  check: (_, trace, expected) =>
    differs('access', 'REPO-VIS-05', trace, [{ checkpoint: 'access', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'wrong read',
      law: 'REPO-VIS-05',
      history: { fixed: 'qualified' },
      corrupt() {
        return [
          {
            checkpoint: 'access',
            value: { role: 'none', publicSummary: false, transferred: false },
          },
        ]
      },
    },
  ],
})
