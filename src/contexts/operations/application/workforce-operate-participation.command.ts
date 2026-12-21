import { matchesExpectedSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type {
  Access,
  ActivityInput,
  ActivityResult,
  ActivityScope,
  ActivityWrite,
  CheckInOutEvent,
} from '../contracts/workforce-public.api.ts'
import type {
  ParticipationCommand,
  ParticipationQuery,
  ParticipationSource,
} from '../ports/outbound/workforce-participation.out-port.ts'
import { readParticipation } from './workforce-read-participation.query.ts'
import { recordParticipation } from './workforce-record-participation.command.ts'

/** Authorize on each attempt. Only a new direct write may request a private delivery.
 * Publish inside the transaction and dispatch the original occurrence after success.
 */
export async function operateParticipation(
  subject: string,
  input: ActivityInput,
  ports: {
    snapshot: UnitOfWork['run']
    unitOfWork: UnitOfWork
    authorize: (scope: TransactionScope, target: ActivityScope) => Promise<Access | undefined>
    query: (
      scope: TransactionScope,
      authorize: ParticipationSource['authorize'],
    ) => ParticipationQuery
    command: (
      scope: TransactionScope,
      write: ActivityWrite,
      authorize: ParticipationSource['authorize'],
      publish: (event: CheckInOutEvent) => void,
    ) => ParticipationCommand
    publish: (scope: TransactionScope, event: CheckInOutEvent) => void
    dispatch: (event: CheckInOutEvent) => Promise<unknown>
    deliver?: (event: Pick<CheckInOutEvent, 'repositoryId' | 'id'>) => Promise<unknown>
    now: () => number
  },
): Promise<ActivityResult> {
  if (!matchesExpectedSubject(subject, input.expectedSubject)) return { status: 'forbidden' }
  if (input.action === 'list' || input.action === 'participation') {
    return ports.snapshot(async (scope) => {
      const access = await ports.authorize(scope, input)
      if (!access) return { status: 'forbidden' } as const
      return readParticipation(
        ports.query(scope, (target) => ports.authorize(scope, target)),
        subject,
        input,
        access,
      )
    })
  }
  const privateResult =
    input.notifySelf === true &&
    input.expectedSubject !== undefined &&
    input.expectedOwnerGeneration !== undefined
      ? { ownerGeneration: input.expectedOwnerGeneration }
      : undefined
  const result = await ports.unitOfWork.run(async (scope) => {
    const access = await ports.authorize(scope, input)
    if (!access) return { status: 'forbidden' } as const
    const command = ports.command(
      scope,
      input,
      (target) => ports.authorize(scope, target),
      (event) => ports.publish(scope, privateResult ? { ...event, privateResult } : event),
    )
    return recordParticipation(command, subject, input, access, ports.now())
  })
  if (result.status === 'ok' && 'event' in result && result.event) {
    await ports.dispatch(result.event)
    if (input.notifySelf && ports.deliver)
      try {
        await ports.deliver(result.event)
      } catch {
        // The occurrence is committed; an uncertain private delivery cannot undo attendance.
        console.warn('Personal delivery unavailable')
      }
  }
  return { status: result.status }
}
