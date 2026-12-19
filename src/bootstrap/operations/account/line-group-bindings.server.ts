/** @publicServerContract */
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import {
  bindingSettingsInScope,
  lineGroupBindings,
} from '../../../infrastructure/persistence/channel/firestore/line-group-bindings.server.ts'

/** Provide Account capabilities for the current attempt. */
export const lineGroupBindingAccess = bindingSettingsInScope

export function identifyLineGroup(subject: string, groupId: string, timestamp: number) {
  return lineGroupBindings(adminFirestore()).identify(subject, groupId, timestamp)
}

export function leaveLineGroup(groupId: string, timestamp: number) {
  return lineGroupBindings(adminFirestore()).leave(groupId, timestamp)
}
