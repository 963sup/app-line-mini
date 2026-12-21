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
  | (Origin & { status: 'moving'; origin?: Origin; movementId: string })
  | (Origin & { status: 'ok'; sessionId: string })
  | { status: 'none' | 'unavailable' | 'conflict' | 'forbidden' | 'unauthenticated' }

/** Compose navigation intent from authorized projections; source commands still reauthorize. */
export function participationTargets(
  intent: QuickParticipationIntent,
  eligible: ReadonlyArray<Candidate>,
  active?: Active,
  repositoryId?: string,
) {
  function findSource(source: Origin) {
    return eligible.find(
      (c) =>
        c.ownerId === source.ownerId &&
        c.repositoryId === source.repositoryId &&
        c.ownerGeneration === source.ownerGeneration &&
        (!repositoryId || repositoryId === c.repositoryId),
    )
  }

  function pairedTarget(
    source: Origin | undefined,
    details: { sessionId: string } | { movementId: string; arrival?: true },
  ) {
    const target = source && findSource(source)
    return target
      ? { status: 'ok' as const, candidates: [{ ...target, ...details }] }
      : { status: 'no-source' as const }
  }

  if (intent === 'cancel-movement') {
    if (active?.status !== 'moving' && active?.status !== 'cancel-only')
      return { status: 'no-movement' } as const
    return pairedTarget(active.origin, { movementId: active.movementId })
  }
  if (intent === 'movement' || intent === 'check-in' || intent === 'check-out') {
    if (active?.status === 'moving') {
      if (intent === 'check-out') return { status: 'no-active' } as const
      return pairedTarget(active, { arrival: true, movementId: active.movementId })
    }
    if (intent === 'movement') {
      if (active?.status !== 'ok') return { status: 'no-active' } as const
      const origin = findSource(active)
      if (!origin) return { status: 'no-source' } as const
      const candidates = eligible
        .filter((c) => c.repositoryId !== origin.repositoryId)
        .map((c) => ({ ...c, origin: { ...origin, sessionId: active.sessionId } }))
      return candidates.length
        ? { status: 'ok' as const, candidates }
        : { status: 'no-source' as const }
    }
    if (
      !active ||
      (active.status !== 'ok' && active.status !== 'none' && active.status !== 'unavailable')
    )
      return { status: 'denied' } as const
    if (intent === 'check-in' && active.status === 'ok') return { status: 'active' } as const
    if (intent === 'check-out') {
      if (active.status !== 'ok') return { status: 'no-active' } as const
      return pairedTarget(active, { sessionId: active.sessionId })
    }
    if (repositoryId) eligible = eligible.filter((c) => c.repositoryId === repositoryId)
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
