import type { GroupBinding } from '../../../contexts/communication/contracts/channel-persistence.api.ts'

/** Never expose the managing subject or other capabilities to a group consumer. */
function evidence(row: GroupBinding) {
  const { ownerId, incarnation, groupId, capturedAt, activatedAt, state } = row
  return { ownerId, incarnation, groupId, capturedAt, activatedAt, state }
}

export function attendanceSource(row: GroupBinding) {
  return {
    ...evidence(row),
    resource: row.resource,
    capabilities: { 'check-in-out': row.capabilities['check-in-out'] },
  }
}

export function notificationSource(row: GroupBinding) {
  return {
    ...evidence(row),
    revision: row.revision,
    capabilities: { 'issue-closed': row.capabilities['issue-closed'] },
  }
}
