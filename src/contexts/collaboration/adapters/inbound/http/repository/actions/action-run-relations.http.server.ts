import { readVersionControlForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { relatedRepository } from '../repository/read-address.http.server.ts'

export async function runDetails(
  actor: Parameters<typeof relatedRepository>[0],
  scope: { repositoryId: string; ownerId: string },
  request: Request,
  route: { owner: string; repo: string },
) {
  const [repository, versions] = await Promise.all([
    relatedRepository(actor, scope, request, route),
    readVersionControlForActor(actor, {
      repositoryId: scope.repositoryId,
      ownerId: scope.ownerId,
      subject: actor.subject,
    }),
  ])
  if (!repository || versions.status !== 'ok') return
  const history = new Map(versions.commits.map((c) => [c.id, c]))
  return (id: string) => {
    const revision = history.get(id)
    // A Firestore actor has no Git author email. Do not project the UID as an email.
    const head_commit = revision
      ? {
          id,
          tree_id: id,
          message: revision.message,
          timestamp: new Date(revision.committedAt).toISOString(),
          author: null,
          committer: null,
        }
      : null
    return { repository, head_repository: repository, head_commit, pull_requests: null }
  }
}
