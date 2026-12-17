/** @publicServerContract */
import { adminFirestore } from '../../../infrastructure/index.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import {
  bindingSettingsInScope,
  lineGroupBindings,
} from '../../../infrastructure/persistence/account/firestore/line-group-bindings.server.ts'
import type { LineCapability } from '../../../contexts/account/contracts/client.ts'
import { manageLineGroup } from '../../../contexts/account/contracts/application.ts'
import type {
  LineBindingInput,
  ManagedLineResource,
} from '../../../contexts/account/contracts/application.ts'

/** Provide Account capabilities for the current attempt. */
export const lineGroupBindingAccess = bindingSettingsInScope

export function identifyLineGroup(subject: string, groupId: string, timestamp: number) {
  return lineGroupBindings(adminFirestore()).identify(subject, groupId, timestamp)
}

export function leaveLineGroup(groupId: string, timestamp: number) {
  return lineGroupBindings(adminFirestore()).leave(groupId, timestamp)
}

export function manageLineGroupBinding(
  scope: TransactionScope,
  input: LineBindingInput,
  subject: string,
  target: ManagedLineResource,
  initialCapability?: LineCapability,
) {
  return manageLineGroup(
    input,
    subject,
    target,
    lineGroupBindingAccess(scope),
    Date.now(),
    initialCapability,
  )
}
