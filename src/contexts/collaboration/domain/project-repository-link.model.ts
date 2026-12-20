/** An archived repository can remain visible, but its link cannot be changed. */
export function sharesProjectOwner(ownerId: string, repository: { ownerId: string }) {
  return repository.ownerId === ownerId
}

export function canLinkRepository(
  ownerId: string,
  repository: { ownerId: string; archived?: boolean } | undefined,
) {
  return repository !== undefined && sharesProjectOwner(ownerId, repository) && !repository.archived
}
