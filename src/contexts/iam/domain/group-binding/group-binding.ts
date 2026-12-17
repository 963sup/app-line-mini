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

/** Equal or older webhook events cannot reopen consumed proof or roll back the last Bot departure. */
export function advancesGroupEvidence(previous: unknown, observedAt: number) {
  return typeof previous !== 'number' || previous < observedAt
}

export function canConsumeGroupLookup(
  used: unknown,
  capturedAt: unknown,
  now: number,
): capturedAt is number {
  return (
    (used === undefined || used === false) &&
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
  capabilities: Array<LineCapability>
}
export type LineBindingSettings = {
  bindings: Array<LineBindingView>
  available: Array<LineCapability>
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

/** Departure at the lookup instant invalidates that proof as well. */
export function presentSinceLookup(departedAt: unknown, capturedAt: number) {
  return (
    Number.isFinite(capturedAt) &&
    (departedAt === undefined ||
      (typeof departedAt === 'number' && Number.isFinite(departedAt) && departedAt < capturedAt))
  )
}
