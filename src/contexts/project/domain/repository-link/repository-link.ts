export function canLinkRepository(
  ownerId: string,
  repository: { ownerId: string; archived?: boolean } | undefined,
) {
  return !!repository && repository.ownerId === ownerId && !repository.archived
}
