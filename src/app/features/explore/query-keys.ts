export const exploreScope = (subject: string) => ['explore', subject] as const
export const searchScope = (subject: string, ownerId: string | null) =>
  [...exploreScope(subject), 'search', ownerId] as const
export const browseScope = (subject: string, ownerId: string) =>
  [...exploreScope(subject), 'browse', ownerId] as const
export const resourceListKey = (
  subject: string,
  view: import('../../../contexts/explore/contracts/client').ResourceView,
  cursor: string | undefined,
) => [...exploreScope(subject), 'all', view, cursor] as const
