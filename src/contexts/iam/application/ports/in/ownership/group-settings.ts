import type { ResourceScope } from '../../../../../../core/resource/scope.ts'
import type { LineCapability } from '../../../../domain/ownership/capabilities.ts'

export type LineBindingInput = { resource: ResourceScope } & (
  | { action: 'inspect' }
  | { action: 'bind'; groupId: string }
  | { action: 'remove'; groupId: string }
  | { action: 'set-state'; groupId: string; enabled: boolean }
  | { action: 'set-capability'; groupId: string; enabled: boolean; capability: LineCapability }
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
