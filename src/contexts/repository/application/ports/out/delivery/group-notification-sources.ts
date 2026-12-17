import type { GroupBinding } from '../../../../../iam/contracts/index.ts'
import type { ResourceScope } from '../../../../../../core/resource/scope.ts'

import type { GroupNotificationRepository } from '../../../../domain/delivery/group-delivery.ts'

/** Repository rechecks current delivery eligibility using binding and presence facts from IAM. */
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
