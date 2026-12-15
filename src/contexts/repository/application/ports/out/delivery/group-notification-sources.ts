import type { GroupBinding } from '../../../../../account/contracts/index.ts'
import type { ResourceScope } from '../../../../../../core/resource/scope.ts'

import type { GroupNotificationRepository } from '../../../../domain/delivery/group-delivery.ts'

/** The delivery policy consumes capability and binding facts from Interaction. */
type GroupNotificationBinding = Pick<
  GroupBinding,
  | 'ownerId'
  | 'incarnation'
  | 'groupId'
  | 'revision'
  | 'state'
  | 'activatedAt'
  | 'capabilities'
  | 'capturedAt'
>

export type GroupNotificationSources = {
  repository: (id: string) => Promise<GroupNotificationRepository | undefined>
  bindings: (resource: ResourceScope) => Promise<Array<GroupNotificationBinding>>
  isPresent: (binding: Pick<GroupNotificationBinding, 'groupId' | 'capturedAt'>) => Promise<boolean>
}
