export type RestrictedAnnouncement = Readonly<{
  id: string
  sourceSubject: string
  title: string
  withdrawnAt?: number
}>

export type RestrictedAccess = { canManage: boolean; archived: boolean; subject: string }
export type RestrictedCommand = { action: 'read' | 'adopt' } | { action: 'withdraw'; now: number }
export function permitsAdoption(facts: RestrictedAnnouncement, access: RestrictedAccess) {
  return access.canManage && facts.sourceSubject === access.subject && !access.archived
}
export function decideRestricted(
  command: RestrictedCommand,
  facts: RestrictedAnnouncement,
  current: RestrictedAnnouncement | null | undefined,
  subject: string,
) {
  if (current === null) return { status: 'forbidden' } as const
  if (current && current.sourceSubject !== subject) return { status: 'forbidden' } as const
  if (command.action === 'read')
    return current
      ? ({ status: 'ok', record: current } as const)
      : ({ status: 'not-found' } as const)
  const record = current ?? facts
  if (!record.title.trim()) return { status: 'invalid' } as const
  if (command.action === 'withdraw' && record.withdrawnAt === undefined) {
    const withdrawn = { ...record, withdrawnAt: command.now }
    return { status: 'ok', record: withdrawn } as const
  }
  return { status: 'ok', record } as const
}
