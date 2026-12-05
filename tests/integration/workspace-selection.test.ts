import assert from 'node:assert/strict'
import test from 'node:test'
import { workspaceSelection } from '../../src/contexts/account/contracts/workspace-selection.ts'
import { parse } from '../../src/contexts/account/adapters/in/read-account.input.ts'
import { teamOptionLabels } from '../../src/contexts/account/ui/team-option-labels.ts'

test('URL 與私人查詢共用帳戶邊界；團隊需要有效的工作區', () => {
  const org = 'organization:' + crypto.randomUUID()
  const team = 'enterprise:' + crypto.randomUUID() + '/' + crypto.randomUUID()
  for (const workspace of ['', '   ', 'x'.repeat(513), {}, 12]) {
    assert.deepEqual(workspaceSelection({ workspace, team }), {})
    assert.throws(() => parse({ accountId: workspace }))
  }
  assert.deepEqual(workspaceSelection({ workspace: org, team }), { workspace: org, team })
  assert.deepEqual(workspaceSelection({ workspace: org, team: 'invalid' }), { workspace: org })
  assert.deepEqual(workspaceSelection({ workspace: 'person', team }), { workspace: 'person' })
})

test('同名團隊只依可見父鏈辨識，同一路徑仍可用穩定識別區分', () => {
  const make = (id: string, name: string, parentTeamId?: string) => ({ id, name, ownerAccountId: 'org', parentTeamId })
  const labels = teamOptionLabels([make('a','北區'), make('b','南區'), make('x','營運','a'), make('y','營運','b'),
    make('z','營運','hidden'), make('w','營運','hidden'), make('u','人事','a')])
  assert.equal(labels.get('x'), '北區 › 營運')
  assert.equal(labels.get('y'), '南區 › 營運')
  assert.equal(labels.get('u'), '人事')
  assert.equal(labels.get('z'), '營運（z）')
  assert.equal(labels.get('w'), '營運（w）')
})

test('Project 與 Repository 的名稱接受顯示文字，組織範圍只接受組織識別', async () => {
  const { organizationScope } = await import('../../src/contexts/account/contracts/index.ts')
  const { projectTitle } = await import('../../src/contexts/project/domain/project.ts')
  const { repositoryName } = await import('../../src/contexts/repository/domain/repository.ts')
  for (const normalize of [projectTitle, repositoryName]) {
    assert.equal(normalize('  共同作業  '), '共同作業')
    assert.equal(normalize('x'.repeat(512)), 'x'.repeat(512))
    for (const invalid of [' ', null, 'x'.repeat(513)]) assert.equal(normalize(invalid), undefined)
  }
  const id = crypto.randomUUID()
  assert.deepEqual(organizationScope({organizationId:'organization:' + id}), {organizationId:'organization:' + id})
  assert.throws(() => organizationScope({organizationId:'enterprise:' + id}))
})
