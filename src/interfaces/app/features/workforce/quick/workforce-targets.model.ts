import { isOrganizationId } from '../../../../../contexts/governance/contracts/organization-client.api'

export const participationIntents = [
  'check-in',
  'check-out',
  'movement',
  'cancel-movement',
  'break',
  'leave',
  'correction',
  'review',
  'history',
] as const
export type QuickParticipationIntent = (typeof participationIntents)[number]
export type Candidate = {
  ownerId: string
  repositoryId: string
  ownerGeneration: number
  canManage: boolean
  name: string
}
export type Target = Candidate & {
  sessionId?: string
  origin?: Candidate & { sessionId: string }
  movementId?: string
  arrival?: boolean
}
type Origin = Pick<Candidate, 'ownerId' | 'repositoryId' | 'ownerGeneration'>
type Active =
  | { status: 'cancel-only'; origin: Origin; movementId: string }
  | {
      status: 'moving'
      origin?: Origin
      movementId: string
      ownerId: string
      repositoryId: string
      ownerGeneration: number
    }
  | {
      status: 'ok'
      ownerId: string
      repositoryId: string
      ownerGeneration: number
      sessionId: string
    }
  | { status: 'none' | 'unavailable' | 'conflict' | 'forbidden' | 'unauthenticated' }

/** Compose navigation intent from authorized projections; source commands still reauthorize. */
export function participationTargets(
  intent: QuickParticipationIntent,
  eligible: ReadonlyArray<Candidate>,
  active?: Active,
  repositoryId?: string,
) {
  if (intent === 'cancel-movement') {
    if (active?.status !== 'moving' && active?.status !== 'cancel-only')
      return { status: 'no-movement' } as const
    const origin = active.origin
    const target =
      origin &&
      eligible.find(
        (c) =>
          c.ownerId === origin.ownerId &&
          c.repositoryId === origin.repositoryId &&
          c.ownerGeneration === origin.ownerGeneration &&
          (!repositoryId || repositoryId === c.repositoryId),
      )
    return target
      ? { status: 'ok' as const, candidates: [{ ...target, movementId: active.movementId }] }
      : { status: 'no-source' as const }
  }
  if (intent === 'movement' || intent === 'check-in' || intent === 'check-out') {
    if (active?.status === 'moving') {
      if (intent === 'check-out') return { status: 'no-active' } as const
      const target = eligible.find(
        (c) =>
          c.repositoryId === active.repositoryId &&
          c.ownerId === active.ownerId &&
          c.ownerGeneration === active.ownerGeneration &&
          (!repositoryId || repositoryId === c.repositoryId),
      )
      return target
        ? {
            status: 'ok' as const,
            candidates: [{ ...target, arrival: true, movementId: active.movementId }],
          }
        : { status: 'no-source' as const }
    }
    if (intent === 'movement') {
      if (active?.status !== 'ok') return { status: 'no-active' } as const
      const origin = eligible.find(
        (c) =>
          c.repositoryId === active.repositoryId &&
          c.ownerId === active.ownerId &&
          c.ownerGeneration === active.ownerGeneration &&
          (!repositoryId || repositoryId === c.repositoryId),
      )
      if (!origin) return { status: 'no-source' } as const
      const candidates = eligible
        .filter((c) => c.repositoryId !== origin.repositoryId)
        .map((c) => ({ ...c, origin: { ...origin, sessionId: active.sessionId } }))
      return candidates.length
        ? { status: 'ok' as const, candidates }
        : { status: 'no-source' as const }
    }
    if (repositoryId) eligible = eligible.filter((c) => c.repositoryId === repositoryId)

    if (
      !active ||
      (active.status !== 'ok' && active.status !== 'none' && active.status !== 'unavailable')
    )
      return { status: 'denied' } as const
    if (intent === 'check-in' && active.status === 'ok') return { status: 'active' } as const
    if (intent === 'check-out') {
      if (active.status !== 'ok') return { status: 'no-active' } as const
      const match = eligible.find(
        (c) =>
          c.ownerId === active.ownerId &&
          c.repositoryId === active.repositoryId &&
          c.ownerGeneration === active.ownerGeneration,
      )
      return match
        ? { status: 'ok' as const, candidates: [{ ...match, sessionId: active.sessionId }] }
        : { status: 'no-source' as const }
    }
  }
  const candidates: Array<Target> = eligible.filter(
    (c) =>
      (intent !== 'leave' && intent !== 'correction' && intent !== 'review') ||
      (isOrganizationId(c.ownerId) && (intent !== 'review' || c.canManage)),
  )
  return candidates.length
    ? { status: 'ok' as const, candidates }
    : { status: 'no-source' as const }
}
