import type { ResourceScope } from '../../../../core/resource/resource-scope.core.ts'

/** Notification requires current source eligibility, binding and presence facts. */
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
  repository: (
    id: string,
  ) => Promise<{ ownerId: string; incarnation: string; eligible: boolean } | undefined>
  bindings: (resource: ResourceScope) => Promise<Array<GroupNotificationBinding>>
  isPresent: (binding: Pick<GroupNotificationBinding, 'groupId' | 'capturedAt'>) => Promise<boolean>
}
