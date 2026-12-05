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

  async function visibleOwners({ subject, ownerId }: SearchScope) {
    if (ownerId) return [ownerId]
    const memberships = await firestoreOwnership(db).memberships(subject)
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
    async accounts({ subject, term, ownerId }) {
      if (ownerId) return []
      return (await searchPublicProfiles(db, subject, term)).map(({ id, displayName }) => ({
        kind: 'account', id, title: displayName,
      }))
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
