import { matching } from '../../../../../core/query/title.ts'

export type SearchScope = {
  subject: string
  term: string
  ownerId?: string
  profilesOnly?: boolean
}

interface SearchSources {
  memberships: (subject: string) => Promise<Array<{ id: string; name: string }>>
  profiles: (subject: string, term: string) => Promise<Array<{ id: string; displayName: string }>>
}
export async function searchDirectory(
  { subject, term, ownerId }: SearchScope,
  sources: SearchSources,
) {
  const [memberships, profiles] = await Promise.all([
    ownerId ? [] : sources.memberships(subject),
    ownerId ? [] : sources.profiles(subject, term),
  ])
  const organizations = memberships.filter(({ id }) => id.startsWith('organization:'))
  const owners = new Set(ownerId ? [ownerId] : [subject, ...organizations.map(({ id }) => id)])
  return {
    owners,
    hits: [
      ...profiles.map(({ id, displayName }) => ({
        kind: 'account' as const,
        id,
        title: displayName,
      })),
      ...matching(
        organizations.map(({ id, name }) => ({ kind: 'organization' as const, id, title: name })),
        term,
      ),
    ],
  }
}
