export type SearchScope = { subject: string; term: string; ownerId?: string }

export interface SearchSources {
  repositories(ownerId: string, subject: string): Promise<{ id: string; name: string }[]>
  projects(
    ownerId: string,
    subject: string,
  ): Promise<{ id: string; ownerId: string; title: string; number: number }[]>
  memberships(subject: string): Promise<{ id: string; name: string }[]>
  profiles(subject: string, term: string): Promise<{ id: string; displayName: string }[]>
  /** Repository supplies summaries for grants outside the actor's account memberships. */
  directlyGrantedRepositories(
    subject: string,
  ): Promise<{ id: string; ownerId: string; name: string }[]>
}
