import type { BindingChange } from '../../../../domain/group-binding/resource-group.ts'
import type { ResourceScope } from '../../../../../../../core/resource/scope.ts'
import type { LineCapability } from '../../../../domain/group-binding/capabilities.ts'

export type LineBindingInput = { resource: ResourceScope } & (
  | { action: 'inspect' }
  | { action: 'bind'; groupId: string }
  | { action: 'remove'; groupId: string }
  | ({ groupId: string } & BindingChange)
)

export type LineBindingView = {
  groupId: string
  state: 'active' | 'disabled'
  present: boolean
  capabilities: Array<LineCapability>
}
export type LineBindingSettings = {
  bindings: Array<LineBindingView>
  available: Array<LineCapability>
}
