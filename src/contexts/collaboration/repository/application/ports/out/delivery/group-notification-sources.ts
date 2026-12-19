import type { ResourceScope } from '../../../../../../../core/resource/scope.ts'

import type { GroupNotificationRepository } from '../../../../domain/delivery/group-delivery.ts'

/** Repository rechecks current delivery eligibility using binding and presence facts from IAM. */
type GroupNotificationBinding = {
  ownerId: string
  incarnation?: string
  groupId: string
  capturedAt: number
  activatedAt: number
  state: 'active' | 'disabled'
  revision: string
  capabilities: { 'issue-closed'?: number }
}

export type GroupNotificationSources = {
  repository: (id: string) => Promise<GroupNotificationRepository | undefined>
  bindings: (resource: ResourceScope) => Promise<Array<GroupNotificationBinding>>
  isPresent: (binding: Pick<GroupNotificationBinding, 'groupId' | 'capturedAt'>) => Promise<boolean>
}
