import type { WorkChange } from '../../domain/channel-group-binding-group-work.policy.ts'
import type { ResourceScope } from '../../../../core/resource/resource-scope.core.ts'
import type { GroupBinding } from '../../domain/channel-group-binding-resource-group.aggregate.ts'
import type { LineBindingInput } from '../inbound/channel-group-settings.in-port.ts'
import type { LineCapability } from '../../domain/channel-group-binding-capabilities.vo.ts'

export type ManagedLineResource = {
  ownerId: string
  incarnation?: string
  allowed: Array<LineCapability>
}

/**
 * Bound to a single attempt. Only a fresh lookup from the same actor and group
 * may be consumed. A successful bind, consumption and change must commit together.
 */
export type GroupBindingSettings = {
  recordChange: (
    input:
      | Exclude<LineBindingInput, { action: 'inspect' }>
      | {
          action: 'group-work'
          resource: ResourceScope
          groupId: string
          change: WorkChange
        },
    subject: string,
    ownerId: string,
    occurredAt: number,
  ) => void
  bindings: (resource: ResourceScope, groupId?: string) => Promise<Array<GroupBinding>>
  isPresent: (binding: Pick<GroupBinding, 'groupId' | 'capturedAt'>) => Promise<boolean>
  bind: (
    binding: Pick<
      GroupBinding,
      'resource' | 'ownerId' | 'incarnation' | 'groupId' | 'subject' | 'capabilities'
    >,
    decisionTime: number,
  ) => Promise<boolean>
  update: (binding: GroupBinding, renewDeliveryRevision: boolean) => void
  remove: (resource: ResourceScope, groupId: string) => void
}

/** Enumerate candidates and verify presence without granting any binding mutation. */
export type GroupListing = Pick<GroupBindingSettings, 'isPresent'> & {
  forGroup: (groupId: string) => Promise<Array<GroupBinding>>
}
