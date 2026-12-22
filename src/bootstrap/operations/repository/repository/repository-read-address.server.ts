import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository-main.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { repositoryDetail } from '../../../../contexts/collaboration/contracts/repository-projection.schema.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { readRepositoryAddress } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { slugsForActor } from '../../account/account-public.server.ts'
import { listIssuesForActor } from '../issue/repository-list-issues.server.ts'
import { readVersionResourceForActor } from '../version-control/repository-read-version-control.server.ts'

export async function readAddressForActor(
  actor: Principal,
  input: Parameters<typeof readRepositoryAddress>[0],
) {
  const owners = new Map<string, string>()
  const result = await readRepositoryAddress(input, {
    async resolve({ owner, repo }) {
      const a = await slugsForActor(actor, {
        subject: actor.subject,
        collection: 'Repository',
        action: 'resolve',
        username: owner,
        slug: repo,
      })
      if (a.status === 'ok' && a.slug) {
        owners.set(a.id, a.ownerId)
        return { ...a, slug: a.slug }
      }
    },
    issue: async ({ ownerId, id }, detailNumber) =>
      (await listIssuesForActor(actor, { ownerId, repositoryId: id, detailNumber })).status ===
      'ok',
    pull: async ({ ownerId, id }, number) =>
      (
        await readVersionResourceForActor(
          actor,
          { ownerId, repositoryId: id },
          { kind: 'pull', pullNumber: String(number) },
        )
      ).status === 'ok',
  })
  if (result.status !== 'ok') return result
  const ownerId = owners.get(result.id)
  if (!ownerId) return { status: 'not-found' } as const
  const rows = await firestoreRepositories(adminFirestore()).list(
    ownerId,
    actor.subject,
    undefined,
    result.id,
    false,
    { sort: 'pushed' },
  )
  const row = rows.at(0)
  const detail = row && row.name === result.name ? repositoryDetail(row) : undefined
  if (!detail) return { status: 'not-found' } as const
  return { ...result, owner: { ...result.owner, id: ownerId }, ...detail }
}
