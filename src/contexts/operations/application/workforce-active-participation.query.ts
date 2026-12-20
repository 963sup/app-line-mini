import type { Access, ActivityScope } from '../contracts/workforce-public.api.ts'
import type { ParticipationSource } from '../ports/outbound/workforce-participation.out-port.ts'
import {
  activeCheckInSession,
  activeReference,
  canRetainCheckInSource,
} from '../domain/workforce-attendance-participation.aggregate.ts'

/** Resolve one actor-bound pointer, preserving source rejection and corrupt-state distinctions. */
async function resolveActive(
  source: ParticipationSource,
  subject: string,
  local?: { scope: ActivityScope; access: Access },
) {
  const pointer = activeReference(await source.pointer())
  if (pointer === null) return { status: 'none' } as const
  if (pointer === undefined) return { status: 'conflict' } as const
  const { ownerId, repositoryId, sessionId } = pointer
  const here =
    !!local && ownerId === local.scope.ownerId && repositoryId === local.scope.repositoryId
  const permission = here ? local.access : await source.authorize({ ownerId, repositoryId })
  if (!canRetainCheckInSource(pointer, permission, here)) return { status: 'unavailable' } as const
  const session = activeCheckInSession(pointer, await source.session(pointer, sessionId), subject)
  if (!session) return { status: 'conflict' } as const
  return { status: 'ok', here, pointer, session } as const
}

/** Existing scoped readers preserve their original null/undefined and archived-source semantics. */
export async function activeParticipation(
  source: ParticipationSource,
  subject: string,
  scope: ActivityScope,
  access: Access,
) {
  const result = await resolveActive(source, subject, { scope, access })
  if (result.status === 'conflict') return undefined
  if (result.status !== 'ok') return null
  return { here: result.here, session: result.session }
}

/** Global shortcut discloses only the actor's currently authorized, actionable session.
 * An unavailable source never exposes its identity, and a corrupt pointer is not an empty slot.
 */
export async function readOwnActiveParticipation(source: ParticipationSource, subject: string) {
  const result = await resolveActive(source, subject)
  if (result.status === 'none') {
    const movement = await source.movement()
    if (movement) {
      const { destination, origin, id: movementId } = movement
      const sourceAccess = await source.authorize(origin)
      const cancel =
        sourceAccess &&
        !sourceAccess.archived &&
        sourceAccess.ownerGeneration === origin.ownerGeneration
          ? { origin, movementId }
          : undefined
      const permission = await source.authorize(destination)
      if (
        !permission ||
        permission.archived ||
        permission.ownerGeneration !== destination.ownerGeneration
      )
        return cancel
          ? ({ status: 'cancel-only', ...cancel } as const)
          : ({ status: 'conflict' } as const)
      return { status: 'moving', ...destination, movementId, ...(cancel && { origin }) } as const
    }
  }
  if (result.status !== 'ok') return { status: result.status }
  return { status: 'ok' as const, ...result.pointer, checkedInAt: result.session.checkedInAt }
}
