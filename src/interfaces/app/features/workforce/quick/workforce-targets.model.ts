import { isOrganizationId } from '../../../../../contexts/governance/contracts/organization-client.api'
import type { InferOutput } from 'valibot'
import type { listEligibleContract } from '../../../../../contexts/operations/contracts/workforce-activity-list-eligible.contract'
import type { readOwnActiveContract } from '../../../../../contexts/operations/contracts/workforce-activity-read-own-active.contract'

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
type Candidate = Extract<
  InferOutput<typeof listEligibleContract.output>,
  { status: 'ok' }
>['repositories'][number]
export type Target = Candidate & {
  sessionId?: string
  origin?: Candidate & { sessionId: string }
  movementId?: string
  arrival?: boolean
}
type Active = InferOutput<typeof readOwnActiveContract.output>
type Origin = Extract<Active, { status: 'cancel-only' }>['origin']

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
