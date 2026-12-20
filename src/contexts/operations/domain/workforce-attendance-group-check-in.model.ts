import type { ResourceScope } from '../../../core/resource/resource-scope.core.ts'

export type GroupCheckInIntent = {
  capability: 'check-in-out'
  action: 'check-in' | 'check-out' | 'break' | 'movement' | 'cancel-movement'
  target?: string
}

export type GroupCheckInResult = {
  status: string
  resource: ResourceScope | null
}

export type GroupCheckInRecord = {
  eventId: string
  groupId: string
  subject: string | null
  resource: ResourceScope | null
  capability: GroupCheckInIntent['capability']
  action: GroupCheckInIntent['action']
  result: string
  occurredAt: number
}

export function canEnableGroupCheckIn(repository: {
  organizationOwned: boolean
  archived: boolean
}) {
  return repository.organizationOwned && !repository.archived
}
