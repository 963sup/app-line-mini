export type GroupNotificationRepository = {
  ownerId: string
  incarnation: string
  public: boolean
  archived: boolean
}

export function eligibleForGroupDelivery(repository: GroupNotificationRepository) {
  return repository.public && !repository.archived
}
