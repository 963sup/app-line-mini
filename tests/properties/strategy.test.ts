import { expect, test } from 'vitest'
import { registeredPaths } from '../../scripts/operation/context-path.ts'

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
