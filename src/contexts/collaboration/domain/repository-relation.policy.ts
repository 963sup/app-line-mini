/** Resolve scope from current source facts, including on receipt replay. */
export function relationDecision(
  ownerId: string,
  access: {
    ownerId: string
    canRead: boolean
    archived: boolean
    canWrite: boolean
    canManageAccess: boolean
  },
  intent: { admin: boolean; write: boolean },
) {
  if (ownerId !== access.ownerId || !access.canRead) return 'not-found'
  if (intent.admin && !access.canManageAccess) return 'forbidden'
  if (intent.write && (access.archived || !access.canWrite)) return 'forbidden'
  return 'ok'
}
