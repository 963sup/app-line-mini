import type { PublicationRecord } from '../domain/repository-relation.vo.ts'
import { publicUserIdentity } from './repository-projection-fields.schema.ts'
import { publicationIdentity } from '../domain/repository-publication-identity.vo.ts'

type StatusRecord = Extract<PublicationRecord, { kind: 'statuses' }>

// The source record preserves the original actor and retained revision.
export function statusProjection(
  row: StatusRecord,
  repositoryId: string,
  repositoryUrl: string,
  request: Request,
  profiles: ReadonlyMap<string, { login: string; avatarUrl?: string | null } | null>,
) {
  if (!row.commit) throw Error('Status without a retained revision')
  const profile = profiles.get(row.actor)
  const identity = profile && publicUserIdentity(request, profile.login, row.actor)
  const creator = identity
    ? { ...identity, avatar_url: profile.avatarUrl ?? identity.avatar_url }
    : null
  return {
    url: new URL(repositoryUrl + '/statuses/' + encodeURIComponent(row.commit), request.url).href,
    creator,
    avatar_url: creator?.avatar_url ?? null,
    ...publicationIdentity(repositoryId, row),
    state: row.state,
    context: row.context,
    description: row.description,
    target_url: row.target_url,
    sha: row.commit,
  }
}
