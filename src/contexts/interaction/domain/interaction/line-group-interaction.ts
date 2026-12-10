import type { ResourceScope } from '../../../../core/resource/scope.ts'
import type { LineCapability } from '../capability/capabilities.ts'

export type LineGroupInteraction = {
  eventId: string
  groupId: string
  subject: string | null
  resource: ResourceScope | null
  capability: LineCapability
  action: string
  result: string
  occurredAt: number
}
