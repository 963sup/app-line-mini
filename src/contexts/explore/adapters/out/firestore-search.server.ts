import type { Firestore } from 'firebase-admin/firestore'
import { firestoreOwnership, searchPublicProfiles } from '../../../account/composition/persistence.server.ts'
import { firestoreRepositories } from '../../../repository/composition/persistence.server.ts'
import { firestoreProjects } from '../../../project/composition/persistence.server.ts'
import type { SearchScope, SearchSource } from '../../application/ports/out/search-resources.ts'

export function firestoreSearch(db: Firestore): {
  repositories: SearchSource
  accounts: SearchSource
  projects: SearchSource
} {
  const repositories = firestoreRepositories(db)
  const projects = firestoreProjects(db)

  const ownership = firestoreOwnership(db)
  const pendingMemberships = new WeakMap<
    SearchScope, ReturnType<typeof ownership.memberships>
  >()

  function readMemberships(scope: SearchScope) {
    const pending = pendingMemberships.get(scope)
    if (pending) return pending
    const read = ownership.memberships(scope.subject).finally(() => pendingMemberships.delete(scope))
    pendingMemberships.set(scope, read)
    return read
  }

  async function visibleOwners(scope: SearchScope) {
    const { subject, ownerId } = scope
    if (ownerId) return [ownerId]
    const memberships = await readMemberships(scope)
    return [
      subject,
      ...memberships
        .filter((account) => account.id.startsWith('organization:'))
        .map((account) => account.id),
    ]
  }

  function filter<T extends { id: string; title: string }>(entries: T[], term: string) {
    const search = term.toLowerCase()
    return entries
      .filter((entry) => entry.title.toLowerCase().includes(search))
      .sort(
        (a, b) =>
          a.title.toLowerCase().localeCompare(b.title.toLowerCase()) || a.id.localeCompare(b.id),
      )
      .slice(0, 50)
  }

  return {
    async accounts(scope) {
      const { subject, term, ownerId } = scope
      if (ownerId) return []
      const [profiles, memberships] = await Promise.all([
        searchPublicProfiles(db, subject, term),
        readMemberships(scope),
      ])
      const organizations = filter(
        memberships
          .filter(({ id }) => id.startsWith('organization:'))
          .map(({ id, name }) => ({ kind: 'organization' as const, id, title: name })),
        term,
      )
      return [
        ...profiles.map(({ id, displayName }) => ({ kind: 'account' as const, id, title: displayName })),
        ...organizations,
      ]
    },
    async repositories(query) {
      const owners = await visibleOwners(query)
      const results = await Promise.all(
        owners.map(async (ownerId) =>
          (await repositories.list(ownerId, query.subject)).map(({ id, name }) => ({
            id,
            ownerId,
            title: name,
            kind: 'repository' as const,
          })),
        ),
      )
      return filter(results.flat(), query.term)
    },
    async projects(query) {
      const owners = await visibleOwners(query)
      const results = await Promise.all(
        owners.map((ownerId) => projects.summaries(ownerId, query.subject)),
      )
      return filter(results.flat(), query.term).map((project) => ({ ...project, kind: 'project' }))
    },
  }
}
