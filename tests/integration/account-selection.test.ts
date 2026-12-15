import assert from 'node:assert/strict'
import test from 'node:test'
import { parseAccountSelectionSearch } from '../../src/contexts/account/contracts/account-selection.ts'
import { safeParse } from 'valibot'
import { contract as readAccount } from '../../src/contexts/account/contracts/operations/directory/read-account.contract.ts'
import { contract as listAccounts } from '../../src/contexts/account/contracts/operations/directory/list-my-accounts.contract.ts'
import { teamOptionLabels } from '../../src/app/features/account/team/team-option-labels.ts'

void test('URL 與私人查詢共用帳戶邊界；團隊需要有效的所屬帳戶', () => {
  const org = 'organization:' + crypto.randomUUID()
  const team = 'enterprise:' + crypto.randomUUID() + '/' + crypto.randomUUID()
  for (const workspace of ['', '   ', 'x'.repeat(513), {}, 12]) {
    assert.deepEqual(parseAccountSelectionSearch({ workspace, team }), {})
    for (const { input } of [readAccount, listAccounts])
      assert.equal(safeParse(input, { accountId: workspace }).success, false)
  }
  for (const { input } of [readAccount, listAccounts]) {
    assert.equal(safeParse(input, {}).success, true)
    assert.equal(safeParse(input, { accountId: org }).success, true)
    for (const value of [[], [1]]) assert.equal(safeParse(input, value).success, false)
  }
  assert.deepEqual(parseAccountSelectionSearch({ workspace: org, team }), { workspace: org, team })
  assert.deepEqual(parseAccountSelectionSearch({ workspace: org, team: 'invalid' }), {
    workspace: org,
  })
  assert.deepEqual(parseAccountSelectionSearch({ workspace: 'person', team }), {
    workspace: 'person',
  })
})

void test('同名團隊只依可見父鏈辨識，同一路徑仍可用穩定識別區分', () => {
  const make = (id: string, name: string, parentTeamId?: string) => ({
    id,
    name,
    ownerAccountId: 'org',
    parentTeamId,
  })
  const labels = teamOptionLabels([
    make('a', '北區'),
    make('b', '南區'),
    make('x', '營運', 'a'),
    make('y', '營運', 'b'),
    make('z', '營運', 'hidden'),
    make('w', '營運', 'hidden'),
    make('u', '人事', 'a'),
  ])
  assert.equal(labels.get('x'), '北區 › 營運')
  assert.equal(labels.get('y'), '南區 › 營運')
  assert.equal(labels.get('u'), '人事')
  assert.equal(labels.get('z'), '營運（z）')
  assert.equal(labels.get('w'), '營運（w）')
})

void test('Project 與 Repository 的名稱接受顯示文字，組織範圍只接受組織識別', async () => {
  const { organizationScope } = await import('../../src/contexts/account/contracts/index.ts')
  const { projectTitle } = await import('../../src/contexts/project/domain/project/project.ts')
  const { repositoryName } =
    await import('../../src/contexts/repository/domain/repository/repository.ts')
  for (const normalize of [projectTitle, repositoryName]) {
    assert.equal(normalize('  共同作業  '), '共同作業')
    assert.equal(normalize('x'.repeat(512)), 'x'.repeat(512))
    for (const invalid of [' ', null, 'x'.repeat(513)]) assert.equal(normalize(invalid), undefined)
  }
  const id = crypto.randomUUID()
  assert.deepEqual(organizationScope({ organizationId: 'organization:' + id }), {
    organizationId: 'organization:' + id,
  })
  assert.throws(() => organizationScope({ organizationId: 'enterprise:' + id }))
})
