import assert from 'node:assert/strict'
import test from 'node:test'
import { randomBytes } from 'node:crypto'
import { ownershipServices } from '../../src/contexts/account/application/services/ownership.ts'
import { execute as manageTeam } from '../../src/contexts/account/application/commands/manage-teams.ts'
import { mayManageOwners } from '../../src/contexts/iam/composition/account-access.server.ts'
import { firestoreOwnership } from '../../src/contexts/account/adapters/out/firestore-ownership.server.ts'
import { firestoreRepositories } from '../../src/contexts/repository/adapters/out/firestore-repository.server.ts'
import { firestoreProjects } from '../../src/contexts/project/adapters/out/firestore-project.server.ts'
import { removeFirestoreProfile, renameFirestoreProfile } from '../../src/contexts/account/adapters/out/firestore-profile.server.ts'
import { identityFirestore, registerVerifiedLineIdentity, tokenForRegisteredLineUser } from '../../src/integrations/firebase/admin/identity.server.ts'
import { firebaseSessionPrincipal, manageFirebaseSession } from '../../src/integrations/firebase/admin/session.server.ts'
import { emulatorIdToken } from '../support/firebase-auth.ts'

test('LINE registration and workspace resource writes preserve identity and dependencies', async () => {
  const db = identityFirestore()
  const accounts = firestoreOwnership(db)
  const repos = firestoreRepositories(db)
  const projects = firestoreProjects(db)
  const channel = 'resource-lifecycle'
  const subject = 'U' + randomBytes(16).toString('hex')
  const register = () => registerVerifiedLineIdentity(channel, subject)
  const [userId, repeatedId] = await Promise.all([register(), register()])
  assert.equal(repeatedId, userId)
  const customToken = await tokenForRegisteredLineUser(channel, subject)
  assert.ok(customToken)
  const { idToken } = await emulatorIdToken(customToken)
  const origin = 'https://fixture.test'
  const login = () => manageFirebaseSession(new Request(origin, {
    method: 'POST', headers: { origin }, body: JSON.stringify({ idToken }),
  }))
  const result = await login()
  assert.equal(result.status, 204)
  const headers = { cookie: result.headers.getSetCookie()[0].split(';')[0] }
  assert.equal(await firebaseSessionPrincipal(new Request(origin, { headers })), userId)
  assert.ok(await renameFirestoreProfile(userId, '新名稱'))
  assert.equal(decodeURIComponent((await login()).headers.get('x-account-display-name')!), '新名稱')

  const organization = 'organization:' + crypto.randomUUID()
  const enterprise = 'enterprise:' + crypto.randomUUID()
  const ownership = ownershipServices(accounts, mayManageOwners, async id => (await db.collection('users').doc(id).get()).exists)
  const createOrganization = () => ownership.create(organization, userId)
  const createEnterprise = () => ownership.create(enterprise, userId, '舊名稱', organization)
  const created = { status: 'ok', version: 1 }
  assert.deepEqual(await Promise.all([createOrganization(), createOrganization()]), [created, created])
  assert.deepEqual(await Promise.all([createEnterprise(), createEnterprise()]), [created, created])
  assert.equal((await ownership.rename('stranger', organization, 2, '非法修改')).status, 'forbidden')
  assert.equal((await ownership.rename(userId, enterprise, 1, '新企業')).status, 'ok')
  assert.equal((await ownership.rename(userId, organization, 2, '新組織')).status, 'ok')
  assert.deepEqual(await createOrganization(), created)
  assert.deepEqual(await createEnterprise(), created)
  assert.equal((await ownership.create(organization, userId, '不同請求')).status, 'conflict')
  assert.equal((await ownership.create(enterprise, userId, '不同請求', organization)).status, 'conflict')
  assert.equal((await ownership.remove(userId, enterprise, 2)).status, 'conflict')
  assert.equal(await removeFirestoreProfile(userId), false)

  const teams = { ...accounts, mayManage: mayManageOwners }
  const orgTeam = organization + '/' + crypto.randomUUID()
  const orgChild = organization + '/' + crypto.randomUUID()
  const enterpriseTeam = enterprise + '/' + crypto.randomUUID()
  assert.equal((await manageTeam(userId, { action: 'create', accountId: organization, teamId: orgTeam, name: '上層', expectedVersion: 3 }, teams)).status, 'ok')
  assert.equal((await manageTeam(userId, { action: 'create', accountId: organization, teamId: orgChild, parentTeamId: orgTeam, name: '子團隊', expectedVersion: 4 }, teams)).status, 'ok')
  assert.equal((await manageTeam(userId, { action: 'delete', accountId: organization, teamId: orgTeam, expectedVersion: 5 }, teams)).status, 'conflict')
  assert.equal((await manageTeam(userId, { action: 'rename', accountId: organization, teamId: orgChild, name: '新團隊', expectedVersion: 5 }, teams)).status, 'ok')
  assert.equal((await manageTeam(userId, { action: 'delete', accountId: organization, teamId: orgChild, expectedVersion: 6 }, teams)).status, 'ok')
  assert.equal((await manageTeam(userId, { action: 'create', accountId: enterprise, teamId: enterpriseTeam, name: '企業團隊', expectedVersion: 2 }, teams)).status, 'ok')
  assert.equal((await manageTeam(userId, { action: 'link', accountId: organization, teamId: enterpriseTeam, expectedVersion: 7 }, teams)).status, 'ok')
  assert.equal((await manageTeam(userId, { action: 'delete', accountId: enterprise, teamId: enterpriseTeam, expectedVersion: 3 }, teams)).status, 'conflict')

  assert.equal(await repos.create({ id: 'repo', name: '舊庫', owner: { id: organization, kind: 'Organization' } }, 8), true)
  assert.equal(await repos.create({ id: 'other', name: 'Taken', owner: { id: organization, kind: 'Organization' } }, 8), true)
  assert.equal(await repos.rename(organization, 'repo', 'taken', 8), false)
  assert.equal(await repos.rename(organization, 'repo', '新庫', 8), true)
  assert.equal((await repos.list(organization, userId)).find(row => row.id === 'repo')?.name, '新庫')
  const createProject = () => projects.create(organization, 'project', '舊專案', 8)
  const [originalProject, concurrentReplay] = await Promise.all([createProject(), createProject()])
  assert.equal(originalProject?.number, 1)
  assert.deepEqual(concurrentReplay, originalProject)
  assert.equal(await projects.rename(organization, 'project', '新專案', 7), false)
  assert.equal(await projects.rename(organization, 'project', '新專案', 8), true)
  assert.equal((await projects.list(organization, userId, 8))[0]?.title, '新專案')
  assert.deepEqual(await createProject(), originalProject)
  assert.equal(await projects.create(organization, 'project', '新專案', 8), undefined)
  assert.equal((await ownership.remove(userId, organization, 8)).status, 'conflict')
  assert.equal(await projects.remove(organization, 'project', 8), true)
  assert.deepEqual(await createProject(), originalProject)
  assert.deepEqual(await projects.list(organization, userId, 8), [])
  assert.equal(await projects.create(organization, 'project', '重送建立', 8), undefined)
  assert.equal((await projects.create(organization, 'next', '下一個專案', 8))?.number, 2)
  assert.equal(await projects.remove(organization, 'next', 8), true)
  assert.equal(await repos.remove(organization, 'repo', 8), true)
  assert.equal(await repos.remove(organization, 'other', 8), true)
  assert.equal((await manageTeam(userId, { action: 'unlink', accountId: organization, teamId: enterpriseTeam, expectedVersion: 8 }, teams)).status, 'ok')
  assert.equal((await manageTeam(userId, { action: 'rename', accountId: enterprise, teamId: enterpriseTeam, name: '新企業團隊', expectedVersion: 3 }, teams)).status, 'ok')
  assert.equal((await accounts.read(enterprise))?.teams?.find(team => team.id === enterpriseTeam)?.name, '新企業團隊')
  assert.equal((await manageTeam(userId, { action: 'delete', accountId: enterprise, teamId: enterpriseTeam, expectedVersion: 4 }, teams)).status, 'ok')
  assert.equal((await manageTeam(userId, { action: 'detach', accountId: organization, enterpriseId: enterprise, expectedVersion: 9 }, teams)).status, 'ok')
  assert.equal((await ownership.remove(userId, enterprise, 5)).status, 'ok')
  assert.equal((await ownership.remove(userId, organization, 10)).status, 'ok')

  assert.equal(await removeFirestoreProfile(userId), true)
  assert.equal(await firebaseSessionPrincipal(new Request(origin, { headers })), undefined)
  assert.equal(await accounts.create('organization:' + crypto.randomUUID(), userId), false)
  assert.equal(await repos.create({ id: 'stale-repo', name: '過期請求', owner: { id: userId, kind: 'User' } }), false)
  assert.equal(await projects.create(userId, 'stale-project', '過期請求'), undefined)
  const registeredAgain = await register()
  assert.notEqual(registeredAgain, userId)
  assert.ok(await removeFirestoreProfile(registeredAgain))
})
