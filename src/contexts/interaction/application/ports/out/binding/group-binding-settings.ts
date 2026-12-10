import type { ResourceScope } from '../../../../../../core/resource/scope.ts'
import type { GroupBinding } from '../../../../domain/binding/group-binding.ts'
import type { LineCapability } from '../../../../domain/capability/capabilities.ts'

export type ManagedLineResource = {
  ownerId: string
  incarnation?: string
  allowed: LineCapability[]
}

export type GroupBindingSettings = {
  bindings(resource: ResourceScope, groupId?: string): Promise<GroupBinding[]>
  isPresent(binding: GroupBinding): Promise<boolean>
  bind(
    binding: Pick<
      GroupBinding,
      'resource' | 'ownerId' | 'incarnation' | 'groupId' | 'subject' | 'capabilities'
    >,
  ): Promise<boolean>
  update(binding: GroupBinding, renewDeliveryRevision: boolean): void
  remove(resource: ResourceScope, groupId: string): void
}
