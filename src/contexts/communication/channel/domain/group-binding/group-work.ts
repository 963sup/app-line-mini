export type GroupWork = {
  stage: 'reported' | 'delivered' | 'checked' | 'accepted'
  percent: number
  note: string
  updatedAt: number
  by: string
  version: number
}
export type WorkChange = {
  step: 'report' | 'deliver' | 'check' | 'accept' | 'return'
  version: number
  revision: string
  note: string
  percent?: number
}

export function advanceWork(
  current: GroupWork | undefined,
  change: WorkChange,
  subject: string,
  now: number,
): GroupWork | undefined {
  if ((current?.version ?? 0) !== change.version || !Number.isSafeInteger(change.version + 1))
    return
  const note = change.note.trim()
  if (!note || note.length > 1000) return
  const stamp = { by: subject, updatedAt: now, version: change.version + 1, note }
  if (change.step === 'report') {
    if (current && current.stage !== 'reported' && current.stage !== 'accepted') return
    const percent = change.percent
    if (percent === undefined || !Number.isInteger(percent) || percent < 0 || percent > 100) return
    return { ...stamp, stage: 'reported', percent }
  }
  if (!current) return
  if (change.step === 'return' && (current.stage === 'delivered' || current.stage === 'checked'))
    return { ...stamp, stage: 'reported', percent: current.percent }
  if (change.step === 'deliver' && current.stage === 'reported' && current.percent === 100)
    return { ...stamp, stage: 'delivered', percent: 100 }
  if (change.step === 'check' && current.stage === 'delivered')
    return { ...stamp, stage: 'checked', percent: 100 }
  if (change.step === 'accept' && current.stage === 'checked')
    return { ...stamp, stage: 'accepted', percent: 100 }
}

/** Work access follows the repository's current IAM actions. Binding administration stays separate. */
export function permitsWork(
  access: {
    canRead: boolean
    canWrite: boolean
    canMaintain: boolean
    canManageAccess: boolean
    archived: boolean
  },
  step?: WorkChange['step'],
) {
  if (!access.canRead) return false
  if (!step) return true
  if (access.archived) return false
  switch (step) {
    case 'report':
    case 'deliver':
      return access.canWrite
    case 'return':
    case 'check':
      return access.canMaintain
    case 'accept':
      return access.canManageAccess
  }
}
