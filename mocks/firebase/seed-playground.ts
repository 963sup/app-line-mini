import './require-emulators.ts'
import assert from 'node:assert/strict'
import { adminApp } from '../../src/infrastructure/integrations/firebase/admin/app.server.ts'
import { registerVerifiedLineIdentity } from '../../src/infrastructure/persistence/account/firestore/line-identity.server.ts'
import { manageOwnersForActor } from '../../src/bootstrap/operations/account/ownership/manage-owners.server.ts'
import { manageTeamsForActor } from '../../src/bootstrap/operations/account/team/manage-teams.server.ts'
import { listMyAccountsForActor } from '../../src/bootstrap/operations/account/directory/list-my-accounts.server.ts'
import {
  createRepository,
  listRepositories,
} from '../../src/bootstrap/operations/repository/repository/repositories.server.ts'
import { createProjectForActor } from '../../src/bootstrap/operations/project/project/create-project.server.ts'
import { manageRepositoryLinksForActor } from '../../src/bootstrap/operations/project/repository-link/manage-repository-links.server.ts'
import { identifyLineGroup } from '../../src/bootstrap/operations/interaction/line-group-bindings.server.ts'
import { operateGroupSettings } from '../../src/bootstrap/operations/line-messaging/line-group-notifications.server.ts'
import { performAppointment } from '../../src/bootstrap/operations/schedule/appointment.server.ts'
import { groupId } from '../fixtures/line-api-fixtures.ts'
import { mockChannelId, mockIdentities } from '../config/mock-values.ts'

assert.equal(adminApp().options.projectId, 'demo-app-line-mini')
const identity = mockIdentities[0]
const subject = await registerVerifiedLineIdentity(mockChannelId, identity.subject, identity.name)
const actor = { subject }
const organizationId = 'organization:7b816220-e3b6-43e6-9a90-26520ae0934a'
const enterpriseId = 'enterprise:1230ba33-1513-4352-8291-b1fa83f880be'
const enterpriseTeamId = enterpriseId + '/9e2daaed-4daa-476a-af4e-f54a77aa3688'
const organizationTeamId = organizationId + '/6264f2de-99ce-44a5-b7a8-70c042727f7a'

assert.equal(
  (
    await manageOwnersForActor(actor, {
      action: 'create',
      accountId: organizationId,
      name: 'Demo Organization',
    })
  ).status,
  'ok',
)
assert.equal(
  (
    await manageOwnersForActor(actor, {
      action: 'create',
      accountId: enterpriseId,
      organizationId,
      name: 'Demo Enterprise',
    })
  ).status,
  'ok',
)

async function ownershipVersion(accountId: string) {
  const result = await manageOwnersForActor(actor, { action: 'inspect', accountId })
  assert.ok(result.status === 'ok' && 'ownership' in result)
  return result.ownership.version
}

async function ensureTeam(accountId: string, teamId: string, name: string) {
  const directory = await listMyAccountsForActor(actor, { accountId })
  assert.equal(directory.status, 'ok')
  if (directory.teams.some(({ id }) => id === teamId)) return
  const expectedVersion = await ownershipVersion(accountId)
  assert.equal(
    (
      await manageTeamsForActor(actor, {
        action: 'create',
        accountId,
        expectedVersion,
        teamId,
        name,
      })
    ).status,
    'ok',
  )
}

await ensureTeam(enterpriseId, enterpriseTeamId, 'Demo Enterprise Team')
await ensureTeam(organizationId, organizationTeamId, 'Demo Organization Team')
const organization = await listMyAccountsForActor(actor, { accountId: organizationId })
assert.equal(organization.status, 'ok')
if (!organization.teams.some(({ id }) => id === enterpriseTeamId)) {
  assert.equal(
    (
      await manageTeamsForActor(actor, {
        action: 'link',
        accountId: organizationId,
        expectedVersion: await ownershipVersion(organizationId),
        teamId: enterpriseTeamId,
      })
    ).status,
    'ok',
  )
}

const name = 'demo-repository'
const existing = await listRepositories(actor, { ownerId: organizationId })
assert.equal(existing.status, 'ok')
let repositoryId = existing.repositories.find((repository) => repository.name === name)?.id
if (!repositoryId) {
  const created = await createRepository(actor, { ownerId: organizationId, name })
  assert.ok(created.status === 'ok' && created.repository)
  repositoryId = created.repository.id
}
const project = await createProjectForActor(actor, {
  organizationId,
  title: 'Demo Project',
  requestId: 'playground-demo-project-v1',
})
assert.equal(project.status, 'ok')
assert.equal(
  (
    await manageRepositoryLinksForActor(actor, {
      action: 'link',
      projectId: project.project.id,
      repositoryId,
      subject,
    })
  ).status,
  'ok',
)

// Seed the simulator's group observation without issuing a LINE reply or enabling delivery.
const resource = { kind: 'Repository' as const, id: repositoryId }
const groups = await operateGroupSettings(subject, {
  kind: 'scoped',
  data: { action: 'inspect', resource },
})
assert.ok(groups.status === 'ok' && 'bindings' in groups && groups.bindings !== undefined)
if (!groups.bindings.some((binding) => binding.groupId === groupId && binding.present)) {
  await identifyLineGroup(subject, groupId, Date.now())
  const result = await operateGroupSettings(subject, {
    kind: 'scoped',
    data: { action: 'bind', resource, groupId },
  })
  assert.equal(result.status, 'ok')
}

const appointment = { ownerId: organizationId, repositoryId, id: 'demo-kickoff' }
const currentAppointment = await performAppointment(actor, { ...appointment, action: 'read' })
if (currentAppointment.status === 'not-found') {
  const result = await performAppointment(actor, {
    ...appointment,
    action: 'schedule',
    title: 'Demo 跨日交接',
    startsAt: Date.UTC(2027, 0, 1, 23, 30),
    endsAt: Date.UTC(2027, 0, 2, 0, 30),
  })
  assert.equal(result.status, 'ok')
} else assert.equal(currentAppointment.status, 'ok')

// Share only resource locators. The application verifies the actual session and resource access.
console.log(
  '/tools?' +
    new URLSearchParams({
      playground: 'demo',
      workspace: organizationId,
      organization: organizationId,
      enterprise: enterpriseId,
      repository: repositoryId,
      appointment: appointment.id,
      project: String(project.project.number),
    }),
)
