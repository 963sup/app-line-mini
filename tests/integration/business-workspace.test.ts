import assert from 'node:assert/strict'
import test from 'node:test'
import { createBusinessWorkspaceFixture } from '../../mocks/fixtures/business-workspace.ts'
import { visibleTeams } from '../../src/contexts/account/application/queries/team/visible-teams.ts'
import { canEnterTeam } from '../../src/contexts/relationship/domain/relationship/access-team-entry.ts'

void test('同名企業與組織團隊依成員、歸屬與連結顯示', async () => {
  const f = createBusinessWorkspaceFixture()
  const ids = async (subject: string, workspace: string) =>
    (await visibleTeams(subject, workspace, f.read, canEnterTeam)).map((team) => team.id).sort()
  assert.deepEqual(await ids(f.owner, f.north.id), [f.northTeam.id, f.enterpriseTeam.id].sort())
  assert.deepEqual(await ids(f.owner, f.south.id), [f.southTeam.id])
  assert.deepEqual(await ids(f.member, f.north.id), [f.northTeam.id])
  assert.deepEqual(await ids(f.member, f.south.id), [])
  assert.deepEqual(await ids(f.member, f.enterprise.id), [])
})

void test('不同組織的同名專案與儲存庫有獨立識別與查詢範圍', async () => {
  const f = createBusinessWorkspaceFixture()
  for (const list of [f.listOwnedProjects, f.listOwnedRepositories]) {
    const north = await list(f.north.id)
    const south = await list(f.south.id)
    assert.equal(north.length, 1)
    assert.equal(south.length, 1)
    assert.notEqual(north[0].id, south[0].id)
    assert.deepEqual(await list(f.enterprise.id), [])
  }
})
