import type { ResourceScope } from '../../../../../../core/resource/scope.ts'
import type {
  GroupBinding,
  LineBindingInput,
} from '../../../../domain/group-binding/group-binding.ts'
import type { LineCapability } from '../../../../domain/group-binding/capabilities.ts'

export type ManagedLineResource = {
  ownerId: string
  incarnation?: string
  allowed: Array<LineCapability>
}

export type GroupBindingSettings = {
  recordChange: (
    input: Exclude<LineBindingInput, { action: 'inspect' }>,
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
