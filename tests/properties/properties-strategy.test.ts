import { expect, test } from 'vitest'
import {
  contractKey,
  operationFile,
  ownerOf,
  registeredPaths,
} from '../../scripts/operation/operation-context-path.tool.ts'

const active = { platform: { preference: 'established', audit: 'candidate' } }
const areas = ['platform']
const roots = ['platform/preference']
test('active decision paths match the registered subdomain and lifecycle', () => {
  expect(registeredPaths(active, areas, roots).get('preference')).toBe(roots[0])
  expect(() => registeredPaths(active, [...areas, 'extra'], roots)).toThrow()
  expect(() => registeredPaths(active, areas, [...roots, 'platform/sdk'])).toThrow()
  expect(() => registeredPaths(active, areas, [...roots, 'platform/audit'])).toThrow()
  expect(() => registeredPaths(active, areas, [])).toThrow()
  expect(() =>
    registeredPaths({ ...active, other: { preference: 'planned' } }, [...areas, 'other'], roots),
  ).toThrow()
  expect(() => registeredPaths({ platform: { preference: 'typo' } }, areas, roots)).toThrow()
})

test('the filename identifies one active owner, layer and role', () => {
  const root = 'src/contexts/governance/'
  expect(ownerOf(root + 'application/iam-register-line-chat.command.ts')).toBe('iam')
  expect(ownerOf(root + 'contracts/organization-public.api.ts')).toBe('organization')
  for (const path of [
    'iam/application/commands/register.ts',
    'application/iam/register.command.ts',
    'domain/iam-register.command.ts',
    'domain/iam-iam-access.policy.ts',
    'domain/iam-.policy.ts',
    'domain/iam-user.policy.ts.bak',
    'contracts/iam-index.api.ts',
    'contracts/repository-public.api.ts',
    'application/iam-registerLine.command.ts',
  ])
    expect(ownerOf(root + path)).toBeUndefined()
  expect(ownerOf('src/contexts/platform/domain/audit-record.model.ts')).toBeUndefined()
})
test('flat operation files retain the published logical key', () => {
  expect(
    contractKey(
      'src/contexts/governance/contracts/organization-membership-change-team-membership.contract.ts',
    ),
  ).toBe(
    'src/contexts/organization/contracts/operations/membership/change-team-membership.contract.ts',
  )
})

test('qualified transport names have one unambiguous physical contract', () => {
  for (const [owner, capability, operation, expected] of [
    [
      'project',
      'project-item',
      'convert-draft-issue',
      'project-item-convert-draft-issue.contract.ts',
    ],
    ['repository', 'repository', 'create-repository', 'repository-create-repository.contract.ts'],
  ]) {
    expect(operationFile(owner, capability, operation)).toBe(expected)
    expect(contractKey('src/contexts/collaboration/contracts/' + expected)).toBe(
      'src/contexts/' +
        owner +
        '/contracts/operations/' +
        capability +
        '/' +
        operation +
        '.contract.ts',
    )
  }
  expect(() => operationFile('project', 'item', 'convert-draft-issue')).toThrow()
})

test('ports have a consuming owner and exactly one direction', () => {
  const root = 'src/contexts/governance/'
  for (const direction of ['in', 'out']) {
    const name = 'iam-session.' + direction + '-port.ts'
    expect(ownerOf(root + 'ports/' + direction + 'bound/' + name)).toBe('iam')
    expect(ownerOf(root + 'application/' + name)).toBeUndefined()
    expect(
      ownerOf(root + 'ports/' + (direction === 'in' ? 'outbound' : 'inbound') + '/' + name),
    ).toBeUndefined()
    expect(
      ownerOf(root + 'ports/' + direction + 'bound/repository-session.' + direction + '-port.ts'),
    ).toBeUndefined()
  }
})
