import assert from 'node:assert/strict'
import test from 'node:test'
import { organizationVisibility } from '../../../domain/organization-visibility/visible-resources.ts'

test('兩個來源都可讀時各自計算不同的資源識別，缺來源時不產出觀測', () => {
  const repositories = [{ id: 'same' }, { id: 'same' }]
  const projects = [{ id: 'same' }, { id: 'project' }]
  assert.deepEqual(organizationVisibility(repositories, projects), { repositories: 1, projects: 2 })
  assert.deepEqual(organizationVisibility([], []), { repositories: 0, projects: 0 })
  assert.equal(organizationVisibility(repositories, undefined), undefined)
  assert.equal(organizationVisibility(undefined, projects), undefined)
})
