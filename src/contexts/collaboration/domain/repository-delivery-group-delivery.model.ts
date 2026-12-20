export type GroupNotificationRepository = {
  ownerId: string
  incarnation: string
  public: boolean
  archived: boolean
}

export function isRepositoryEligibleForGroupDelivery(repository: GroupNotificationRepository) {
  return repository.public && !repository.archived
}
