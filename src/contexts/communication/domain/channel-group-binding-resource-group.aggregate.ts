import type { GroupWork } from './channel-group-binding-group-work.policy.ts'
import type { ResourceScope } from '../../../core/resource/resource-scope.core.ts'
import type { LineCapability } from './channel-group-binding-capabilities.vo.ts'

export type GroupBinding = Readonly<{
  work?: GroupWork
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
}>

/** Resource transfers and recreated scopes invalidate earlier bindings. */
export function matchesBindingScope(
  binding: Pick<GroupBinding, 'ownerId' | 'incarnation'>,
  scope: Pick<GroupBinding, 'ownerId' | 'incarnation'>,
) {
  return binding.ownerId === scope.ownerId && binding.incarnation === scope.incarnation
}

/** A verified pairing starts active at the decision time, after the last Bot departure. */
export function activateGroupBinding(
  input: Pick<
    GroupBinding,
    'resource' | 'ownerId' | 'incarnation' | 'groupId' | 'subject' | 'capabilities'
  >,
  capturedAt: number,
  decisionTime: number,
  revision: string,
): GroupBinding {
  return { ...input, capturedAt, state: 'active', revision, activatedAt: decisionTime }
}

export type BindingChange =
  | { action: 'set-state'; enabled: boolean }
  | { action: 'set-capability'; enabled: boolean; capability: LineCapability }

/** An unchanged setting preserves its eligibility window and delivery revision. */
export function changeBinding(binding: GroupBinding, change: BindingChange, now: number) {
  if (change.action === 'set-state') {
    const state: GroupBinding['state'] = change.enabled ? 'active' : 'disabled'
    if (binding.state === state) return
    return { ...binding, state, activatedAt: change.enabled ? now : binding.activatedAt }
  }
  const { capability, enabled } = change
  if ((binding.capabilities[capability] !== undefined) === enabled) return
  const capabilities = { ...binding.capabilities }
  if (enabled) capabilities[capability] = now
  else delete capabilities[capability]
  return { ...binding, capabilities }
}
