import { projectHumanActivity } from './workforce-project-human-activity.query.ts'
import {
  decideRequest,
  requiresReviewer,
} from '../domain/workforce-review-request-review.policy.ts'
import type { Access, HumanInput, HumanRecord } from '../contracts/workforce-public.api.ts'
import type { HumanRecords } from '../ports/outbound/workforce-human-records.out-port.ts'
import { requestLeave } from '../domain/workforce-leave.aggregate.ts'
import {
  availableParticipationIntervalActions,
  changeParticipationInterval,
  movementIntervalAction,
} from '../domain/workforce-participation-interval.aggregate.ts'
import { correctParticipation } from '../domain/workforce-attendance-participation.aggregate.ts'

const forbidden = { status: 'forbidden' } as const
const conflict = { status: 'conflict' } as const

async function manageHuman(
  store: HumanRecords,
  subject: string,
  input: HumanInput,
  access: Access,
  organization: boolean,
  now: number,
  breakSnapshot?: { active: Awaited<ReturnType<HumanRecords['open']>> },
) {
  if (input.expectedSubject !== subject) return forbidden
  if (input.expectedOwnerGeneration !== access.ownerGeneration) return conflict
  const canManage = organization && access.canManage
  const source = {
    ownerId: input.ownerId,
    repositoryId: input.repositoryId,
    ownerGeneration: access.ownerGeneration,
  }
  if (input.action === 'list') {
    const currentBreak = access.archived ? undefined : await store.open(subject, 'break')
    const currentMovement = access.archived ? undefined : await store.open(subject, 'movement')
    const journey = currentMovement?.destination ? await store.movement(subject) : undefined
    return {
      availableIntervalActions: access.archived
        ? []
        : availableParticipationIntervalActions(
            subject,
            currentBreak,
            currentMovement,
            journey,
            source,
            now,
          ),
      status: 'ok',
      rows: projectHumanActivity(await store.list(canManage ? undefined : subject), {
        subject,
        canReview: canManage,
        active: organization && !access.archived,
        now,
      }),
      canManage,
      organization,
      archived: access.archived,
    } as const
  }
  const { action } = input
  if (requiresReviewer(action) && !canManage) return forbidden
  const id = store.key([subject, input.requestId])
  const fingerprint = store.key([
    action,
    'targetId' in input ? input.targetId : null,
    'from' in input ? input.from : null,
    'until' in input ? input.until : null,
    'reason' in input ? input.reason : null,
    'sessionId' in input ? (input.sessionId ?? null) : null,
  ])
  const prior = await store.receipt(id)
  if (prior)
    return prior.fingerprint === fingerprint
      ? ({ status: 'ok', id: prior.target } as const)
      : conflict
  if (access.archived) return conflict
  let row: HumanRecord
  if (action === 'cancelMovement') {
    const journey = await store.movement(subject)
    const current = await store.open(subject, 'movement')
    if (!current || movementIntervalAction(current, journey, source) !== 'cancelMovement')
      return conflict
    const result = changeParticipationInterval(
      current,
      { id, subject, kind: 'movement', endId: input.targetId },
      now,
    )
    if (result.status !== 'ok') return conflict
    row = { ...current, status: 'cancelled', until: now }
    store.clearMovement(subject)
  } else if (action === 'startBreak' || action === 'endBreak') {
    const kind = 'break'
    const current = breakSnapshot ? breakSnapshot.active : await store.open(subject, kind)
    const result = changeParticipationInterval(
      current,
      { id, subject, kind, endId: 'targetId' in input ? input.targetId : undefined },
      now,
    )
    if (result.status !== 'ok') return result
    row = {
      ...result.interval,
      requestedAt: result.interval.from,
    }
  } else {
    if (!organization) return forbidden
    if (action === 'requestLeave') {
      const requested = requestLeave({
        id,
        subject,
        from: input.from,
        until: input.until,
        requestedAt: now,
      })
      if (requested.status !== 'ok') return requested
      row = { ...requested.leave, kind: 'leave', reason: input.reason }
    } else if (action === 'correctParticipation') {
      const original = input.sessionId ? await store.session(input.sessionId) : undefined
      if (original && original.ownerGeneration !== access.ownerGeneration) return conflict
      const result = correctParticipation(
        subject,
        {
          id,
          sessionId: input.sessionId,
          checkedInAt: input.from,
          checkedOutAt: input.until,
          reason: input.reason,
        },
        original,
        now,
      )
      if (result.status !== 'ok') return result
      const c = result.correction
      row = {
        id,
        subject,
        kind: 'correction',
        from: c.checkedInAt,
        until: c.checkedOutAt,
        reason: c.reason,
        requestedAt: c.requestedAt,
        status: c.status,
        ...(c.sessionId && { sessionId: c.sessionId }),
      }
    } else {
      const target = await store.get(input.targetId)
      if (!target) return forbidden
      const decision = decideRequest(target, action, { subject, canReview: canManage }, now)
      if (decision.status !== 'ok') return decision
      row = { ...target, ...decision.patch }
    }
  }
  store.commit(id, fingerprint, row)
  return { status: 'ok', id: row.id } as const
}

/** Check participation before creating a store, and project only rows scoped by Human. */
export async function operateHuman(
  subject: string,
  input: HumanInput,
  ports: {
    access: () => Promise<Access | undefined>
    records: () => HumanRecords
    isOrganization: (id: string) => boolean
    now: () => number
  },
) {
  const access = await ports.access()
  if (!access) return forbidden
  return manageHuman(
    ports.records(),
    subject,
    input,
    access,
    ports.isOrganization(input.ownerId),
    ports.now(),
  )
}

/** The group event receipt and interval update share the same transaction. */
export async function toggleBreak(
  store: HumanRecords,
  subject: string,
  access: Access & { ownerId: string },
  input: {
    repositoryId: string
    ownerId: string
    requestId: string
    requestedAt: number
  },
  now: number,
) {
  const { requestedAt, repositoryId, ownerId, requestId } = input
  if (
    access.archived ||
    access.ownerId !== ownerId ||
    !Number.isSafeInteger(requestedAt) ||
    requestedAt < 0 ||
    requestedAt > now
  )
    return conflict
  const active = await store.open(subject, 'break')
  if (active && active.from > requestedAt) return conflict
  const base = {
    repositoryId,
    ownerId,
    requestId,
    expectedSubject: subject,
    expectedOwnerGeneration: access.ownerGeneration,
  }
  const command: HumanInput = active
    ? { ...base, action: 'endBreak', targetId: active.id }
    : { ...base, action: 'startBreak' }
  const result = await manageHuman(store, subject, command, access, true, requestedAt, { active })
  return result.status === 'ok' ? { status: active ? 'ended' : 'started' } : result
}
