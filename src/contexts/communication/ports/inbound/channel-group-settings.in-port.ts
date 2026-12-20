import type { BindingChange } from '../../domain/channel-group-binding-resource-group.aggregate.ts'
import type { ResourceScope } from '../../../../core/resource/resource-scope.core.ts'
import type { LineCapability } from '../../domain/channel-group-binding-capabilities.vo.ts'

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
