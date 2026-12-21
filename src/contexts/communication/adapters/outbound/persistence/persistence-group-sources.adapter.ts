import type { GroupBinding } from '../../../contracts/channel-persistence.api.ts'

/** Never expose the managing subject or other capabilities to a group consumer. */
function evidence(row: GroupBinding) {
  const { ownerId, incarnation, groupId, capturedAt, activatedAt, state } = row
  return { ownerId, incarnation, groupId, capturedAt, activatedAt, state }
}

export function notificationSource(row: GroupBinding) {
  return {
    ...evidence(row),
    revision: row.revision,
    capabilities: { 'issue-closed': row.capabilities['issue-closed'] },
  }
}
