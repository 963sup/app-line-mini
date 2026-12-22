export type GroupNotificationRepository = {
  organizationOwned: boolean
  public: boolean
  archived: boolean
}

export function isRepositoryEligibleForGroupDelivery(repository: GroupNotificationRepository) {
  return repository.organizationOwned && repository.public && !repository.archived
}
