import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { readRepositoryAddress } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { slugsForActor } from '../../account/account-public.server.ts'
import { listIssuesForActor } from '../issue/repository-list-issues.server.ts'
import { readVersionResourceForActor } from '../version-control/repository-read-version-control.server.ts'

export function readAddressForActor(
  actor: Principal,
  input: Parameters<typeof readRepositoryAddress>[0],
) {
  return readRepositoryAddress(input, {
    async resolve({ owner, repo }) {
      const a = await slugsForActor(actor, {
        subject: actor.subject,
        collection: 'Repository',
        action: 'resolve',
        username: owner,
        slug: repo,
      })
      if (a.status === 'ok' && a.slug) return { ...a, slug: a.slug }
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
}
