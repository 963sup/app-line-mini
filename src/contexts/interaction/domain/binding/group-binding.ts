import type { ResourceScope } from '../../../../core/resource/scope.ts'
import type { LineCapability } from '../capability/capabilities.ts'

export type GroupBinding = {
  resource: ResourceScope
  ownerId: string
  incarnation?: string
  subject: string
  revision: string
  state: 'active' | 'disabled'
  groupId: string
  capturedAt: number
  activatedAt: number
  capabilities: Partial<Record<LineCapability, number>>
}

export function canConsumeGroupLookup(
  used: unknown,
  capturedAt: unknown,
  now: number,
): capturedAt is number {
  return (
    used !== true &&
    typeof capturedAt === 'number' &&
    capturedAt <= now &&
    capturedAt > now - 10 * 60_000
  )
}

export type LineBindingInput = { resource: ResourceScope } & (
  | { action: 'inspect' }
  | { action: 'bind'; groupId: string }
  | { action: 'remove'; groupId: string }
  | { action: 'set-state'; groupId: string; enabled: boolean }
  | { action: 'set-capability'; groupId: string; enabled: boolean; capability: LineCapability }
)

export type LineBindingView = Pick<GroupBinding, 'groupId' | 'state'> & {
  present: boolean
  capabilities: LineCapability[]
}
export type LineBindingSettings = {
  bindings: LineBindingView[]
  available: LineCapability[]
}
