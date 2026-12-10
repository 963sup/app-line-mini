import type { GroupBinding } from '../../../../../interaction/contracts/index.ts'
import type { ResourceScope } from '../../../../../../core/resource/scope.ts'

import type { GroupNotificationRepository } from '../../../../domain/delivery/group-delivery.ts'

export type GroupNotificationSources = {
  repository(id: string): Promise<GroupNotificationRepository | undefined>
  bindings(resource: ResourceScope): Promise<GroupBinding[]>
  isPresent(binding: GroupBinding): Promise<boolean>
}
