import type { User } from '../domain/organization-account-user.entity.ts'
import { directoryOwners } from '../domain/organization-account-directory-owners.policy.ts'
import { compareByTitle } from '../contracts/organization-public.api.ts'
import type { TitledResource } from '../contracts/organization-public.api.ts'

function matching<T extends TitledResource>(entries: Array<T>, term: string) {
  const needle = term.toLowerCase()
  return entries
    .filter((entry) => entry.title.toLowerCase().includes(needle))
    .sort(compareByTitle)
    .slice(0, 50)
}

/** Bound each source kind independently while retaining sequential reads of its owners. */
async function collectOwnerMatches<T extends TitledResource>(
  { subject, term }: SearchScope,
  owners: ReadonlySet<string>,
  read: (ownerId: string, subject: string) => Promise<Array<T>>,
  initial: Array<T> = [],
) {
  let hits = matching(initial, term)
  for (const ownerId of owners) hits = matching([...hits, ...(await read(ownerId, subject))], term)
  return hits
}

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
async function searchDirectory({ subject, term, ownerId }: SearchScope, sources: SearchSources) {
  const [memberships, profiles] = await Promise.all([
    ownerId ? [] : sources.memberships(subject),
    ownerId ? [] : sources.profiles(subject, term),
  ])
  const { organizations, owners } = directoryOwners(subject, ownerId, memberships)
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
  repositories: (ownerId: string, subject: string) => Promise<Array<{ id: string; name: string }>>
  projects: (
    ownerId: string,
    subject: string,
  ) => Promise<Array<{ id: string; ownerId: string; title: string; number: number }>>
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
  const { subject, ownerId: requestedOwner } = query
  const [directory, direct] = await Promise.all([
    searchDirectory(query, sources),
    requestedOwner ? [] : sources.directlyGrantedRepositories(subject),
  ])
  const { owners } = directory
  const directHits = direct
    .filter(({ ownerId }) => !owners.has(ownerId))
    .map(({ id, ownerId, name }) => ({ kind: 'repository' as const, id, ownerId, title: name }))
  const [repositories, projects] = await Promise.all([
    collectOwnerMatches(
      query,
      owners,
      async (owner, actor) =>
        (await sources.repositories(owner, actor)).map(({ id, name }) => ({
          kind: 'repository' as const,
          id,
          ownerId: owner,
          title: name,
        })),
      directHits,
    ),
    collectOwnerMatches(query, owners, async (owner, actor) =>
      (await sources.projects(owner, actor)).map((project) => ({
        ...project,
        kind: 'project' as const,
      })),
    ),
  ])
  return { status: 'ok', hits: [...repositories, ...projects, ...directory.hits] } as const
}
