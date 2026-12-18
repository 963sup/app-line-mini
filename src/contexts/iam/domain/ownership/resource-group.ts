import type { ResourceScope } from '../../../../core/resource/scope.ts'
import type { LineCapability } from './capabilities.ts'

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
