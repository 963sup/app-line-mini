/** @publicServerContract */
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreTransaction } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { lineGroupBindings } from '../../../infrastructure/persistence/interaction/firestore/line-group-bindings.server.ts'
import type { LineCapability } from '../../../contexts/interaction/contracts/client.ts'
import {
  manageLineGroup,
  type ManagedLineResource,
  type GroupBinding,
  type LineBindingInput,
} from '../../../contexts/interaction/contracts/application.ts'
import type { ResourceScope } from '../../../core/resource/scope.ts'

export function lineGroupBindingAccess(scope: TransactionScope) {
  const { db, transaction } = firestoreTransaction(scope)
  const store = lineGroupBindings(db)
  return {
    recordChange: (
      input: Exclude<LineBindingInput, { action: 'inspect' }>,
      subject: string,
      ownerId: string,
      occurredAt: number,
    ) => store.recordChange(transaction, input, subject, ownerId, occurredAt),
    bindings: (resource: ResourceScope, groupId?: string) =>
      store.list(resource, transaction, groupId),
    isPresent: (binding: Parameters<typeof store.isPresent>[0]) =>
      store.isPresent(binding, transaction),
    bind: (input: Parameters<typeof store.bind>[1]) => store.bind(transaction, input, Date.now()),
    update: (binding: GroupBinding, renewDeliveryRevision: boolean) =>
      store.update(transaction, binding, renewDeliveryRevision),
    remove: (resource: ResourceScope, groupId: string) =>
      store.remove(transaction, resource, groupId),
  }
}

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
