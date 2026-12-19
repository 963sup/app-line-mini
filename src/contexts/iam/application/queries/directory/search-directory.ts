import type { User } from '../../../domain/account/user.ts'
import { governedAccountKind } from '../../../domain/relationship/governance-namespace.ts'
import { matching } from '../../../../../core/query/title.ts'

export type SearchScope = {
  subject: string
  term: string
  ownerId?: string
  profilesOnly?: boolean
}

function profileHit({ id, displayName }: Pick<User, 'id' | 'displayName'>) {
  return { kind: 'account' as const, id, title: displayName }
}
interface SearchSources {
  memberships: (subject: string) => Promise<Array<{ id: string; name: string }>>
  profiles: (
    subject: string,
    term: string,
    picker?: boolean,
  ) => Promise<Array<Pick<User, 'id' | 'displayName'>>>
}
export async function searchDirectory(
  { subject, term, ownerId }: SearchScope,
  sources: SearchSources,
) {
  const [memberships, profiles] = await Promise.all([
    ownerId ? [] : sources.memberships(subject),
    ownerId ? [] : sources.profiles(subject, term),
  ])
  const organizations = memberships.filter(({ id }) => governedAccountKind(id) === 'Organization')
  const owners = new Set(ownerId ? [ownerId] : [subject, ...organizations.map(({ id }) => id)])
  return {
    owners,
    hits: [
      ...profiles.map(profileHit),
      ...matching(
        organizations.map(({ id, name }) => ({ kind: 'organization' as const, id, title: name })),
        term,
      ),
    ],
  }
}

type Grant = { id: string; ownerId: string; name: string }
type DirectoryCapabilities = SearchSources & {
  directlyGrantedRepositories: (subject: string) => Promise<Array<Grant>>
  repositories: (
    owners: ReadonlySet<string>,
    direct: Array<Grant>,
  ) => Promise<Array<{ id: string; ownerId: string; kind: 'repository'; title: string }>>
  projects: (
    owners: ReadonlySet<string>,
  ) => Promise<
    Array<{ id: string; ownerId: string; kind: 'project'; title: string; number: number }>
  >
}

/** Profile pickers never touch resource grants. A selected owner limits both resource sources. */
export async function searchResourceDirectory(query: SearchScope, sources: DirectoryCapabilities) {
  if (query.profilesOnly) {
    const rows = await sources.profiles(query.subject, query.term, true)
    return {
      status: 'ok',
      hits: rows.map(profileHit),
    } as const
  }
  const { subject, ownerId } = query
  const [directory, direct] = await Promise.all([
    searchDirectory(query, sources),
    ownerId ? [] : sources.directlyGrantedRepositories(subject),
  ])
  const [repositories, projects] = await Promise.all([
    sources.repositories(directory.owners, direct),
    sources.projects(directory.owners),
  ])
  return { status: 'ok', hits: [...repositories, ...projects, ...directory.hits] } as const
}
