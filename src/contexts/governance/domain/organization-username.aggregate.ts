import { isOrganizationId } from './organization-account-governed-account.entity.ts'
import { planNameChange } from '../../../core/resource/resource-namespace.core.ts'
import type { NameBindings, Namespace } from '../../../core/resource/resource-namespace.core.ts'
import { sameResourceRef } from '../../../core/resource/resource-ref.core.ts'
import type { ResourceRef } from '../../../core/resource/resource-ref.core.ts'

/** Public names span both kinds. The account ID is stable across renames. */
export type UsernameTarget = ResourceRef<'User' | 'Organization'>
export type UsernameState = Readonly<{ name: string | null; version: number }>
export type UsernameIntent = { target: UsernameTarget; name: string; expectedVersion: number }
export type UsernameReceipt = UsernameIntent & Readonly<{ version: number }>

/**
 * Reconcile an authorized intent before comparing versions. A replay reports the original
 * outcome even after later renames, and must never restore that old name.
 */
export function decideUsername(
  intent: UsernameIntent,
  current: UsernameState,
  bindings: NameBindings,
  receipt: UsernameReceipt | undefined,
):
  | { status: 'invalid' | 'conflict' | 'inconsistent' }
  | { status: 'bind' | 'unchanged' | 'replay'; version: number } {
  return decideName('platform', intent, current, bindings, receipt)
}
type Intent = Omit<UsernameIntent, 'target'> & {
  target: UsernameTarget | ResourceRef<'Repository' | 'Team' | 'Enterprise'>
}
export function decideName(
  scope: Namespace,
  intent: Intent,
  current: UsernameState,
  bindings: NameBindings,
  receipt: (Intent & { version: number }) | undefined,
): ReturnType<typeof decideUsername> {
  const { target, name, expectedVersion } = intent
  const plan = planNameChange(scope, target, current.name, name, bindings)
  if (plan.status === 'inconsistent' || plan.status === 'invalid') return plan
  if (receipt) {
    if (
      !sameResourceRef(receipt.target, target) ||
      receipt.name !== name ||
      receipt.expectedVersion !== expectedVersion
    )
      return { status: 'conflict' }
    if (
      receipt.version > current.version ||
      plan.status === 'conflict' ||
      (plan.status === 'bind' && !bindings.get(plan.key))
    )
      return { status: 'inconsistent' }
    return { status: 'replay', version: receipt.version }
  }
  if (expectedVersion !== current.version || plan.status === 'conflict')
    return { status: 'conflict' }
  const version = current.version + (plan.status === 'bind' ? 1 : 0)
  if (!Number.isSafeInteger(version)) return { status: 'inconsistent' }
  return { status: plan.status, version }
}

/** Admit only a single Firebase UID or an existing-format Organization ID. Strip extra properties. */
export function usernameTarget(value: unknown): UsernameTarget | undefined {
  if (!value || typeof value !== 'object' || !('kind' in value) || !('id' in value)) return
  const { kind, id } = value
  if (kind === 'Organization' && isOrganizationId(id)) return { kind, id }
  if (
    kind === 'User' &&
    typeof id === 'string' &&
    id.trim() &&
    /^[^/]{1,128}$/.test(id) &&
    id !== '.' &&
    id !== '..'
  )
    return { kind, id }
}
