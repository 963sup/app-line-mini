import './require-emulators.ts'
import { createProjectForActor } from '../../src/bootstrap/operations/project/project/create-project.server.ts'
import { firestoreInvitations } from '../../src/bootstrap/dependencies/iam/firestore/invitations.server.ts'
import * as repositoryAccess from '../../src/bootstrap/operations/repository/invitation-access.server.ts'
import { adminApp } from '../../src/infrastructure/integrations/firebase-admin/app.server.ts'
import { adminFirestore } from '../../src/infrastructure/index.server.ts'
import { lineIdentity } from '../../src/bootstrap/operations/account/line-identity.server.ts'
import { createRepository } from '../../src/bootstrap/operations/repository/repository/repositories.server.ts'
import { manageAccessForActor } from '../../src/bootstrap/operations/repository/access/manage-access.server.ts'
import { mockChannelId, workspaceIdentities } from '../config/mock-values.ts'
import { createBusinessWorkspaceFixture } from '../fixtures/business-workspace.ts'

/** Explicit demo only. Never reset an existing workspace or grant again on restart. */
export async function seedBusinessWorkspace() {
  if (adminApp().options.projectId !== 'demo-app-line-mini') throw Error('Demo project required')
  const db = adminFirestore()
  const users = {} as Record<keyof typeof workspaceIdentities, string>
  for (const key of Object.keys(workspaceIdentities) as Array<keyof typeof workspaceIdentities>) {
    const identity = workspaceIdentities[key]
    users[key] = await lineIdentity.registerVerifiedLineIdentity(
      mockChannelId,
      identity.subject,
      identity.name,
    )
  }
  let sequence = 0
  const next = () => 'deadbeef-0000-4000-8000-' + String(++sequence).padStart(12, '0')
  const f = createBusinessWorkspaceFixture(users, next)
  const accounts = [f.enterprise, f.north, f.south]
  const refs = accounts.map((a) => db.collection('accounts').doc(a.id))
  const marker = db.doc('mockWorkspaces/business-v1')
  const existing = await db.getAll(...refs)
  const ready = await marker.get()
  if (ready.exists || existing.some((d) => d.exists)) {
    if (
      ready.get('ready') !== true ||
      !existing.every((d) => d.exists && d.get('directOwners')?.includes(users.owner))
    )
      throw Error('Demo scope already occupied or incomplete')
    return { users, northId: f.north.id, southId: f.south.id }
  }
  const batch = db.batch()
  for (const [i, account] of accounts.entries()) {
    const facts = await f.read(account.id)
    if (!facts) throw Error('Missing demo account')
    batch.create(refs[i], {
      version: facts.version,
      members: facts.members,
      directOwners: facts.directOwners,
      teams: facts.teams,
      name: account.name,
      ...(facts.kind === 'Organization' && {
        enterpriseId: f.enterprise.id,
        enterpriseAffiliationVersion: 1,
        linkedTeams: facts.linkedTeams ?? [],
      }),
    })
  }
  await batch.commit()
  async function create(subject: string, ownerId: string, name: string) {
    const result = await createRepository({ subject }, { ownerId, name, requestId: next() })
    if (result.status !== 'ok') throw Error('Demo repository ' + result.status)
    return result.repository.id
  }
  await create(users.personal, users.personal, 'personal')
  const north = await create(
    users.owner,
    f.north.id,
    (await f.listOwnedRepositories(f.north.id))[0].name,
  )
  const south = await create(
    users.owner,
    f.south.id,
    (await f.listOwnedRepositories(f.south.id))[0].name,
  )
  const grants = [
    {
      action: 'set-role',
      ownerId: f.north.id,
      repositoryId: north,
      uid: users.writer,
      role: 'write',
      version: 0,
    },
    {
      action: 'set-role',
      ownerId: f.north.id,
      repositoryId: north,
      uid: users.admin,
      role: 'admin',
      version: 1,
    },
    {
      action: 'grant-direct',
      ownerId: f.north.id,
      repositoryId: north,
      uid: users.summary,
      version: 2,
    },
    {
      action: 'set-role',
      ownerId: f.south.id,
      repositoryId: south,
      uid: users.mixed,
      role: 'write',
      version: 0,
    },
    {
      action: 'grant',
      organizationId: f.north.id,
      expectedVersion: 1,
      repositoryId: north,
      teamId: f.northTeam.id,
      role: 'write',
      accessVersion: 3,
    },
  ] as const
  for (const grant of grants) {
    const result = await manageAccessForActor({ subject: users.owner }, grant)
    if (result.status !== 'ok') throw Error('Demo grant ' + grant.action + ' ' + result.status)
  }
  for (const organizationId of [f.north.id, f.south.id]) {
    const project = await createProjectForActor(
      { subject: users.owner },
      {
        organizationId,
        title: (await f.listOwnedProjects(organizationId))[0].title,
        requestId: next(),
      },
    )
    if (project.status !== 'ok') throw Error('Demo project ' + project.status)
  }
  const invite = await firestoreInvitations(db, repositoryAccess).command(users.owner, {
    action: 'send',
    uid: users.pending,
    target: { ownerId: f.south.id, repositoryId: south },
    attempt: next(),
  })
  if (invite.status !== 'ok') throw Error('Demo invite ' + invite.status)
  await marker.create({ ready: true })
  return { users, northId: f.north.id, southId: f.south.id }
}
