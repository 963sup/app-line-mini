import type { UnitOfWork } from '../../../../../core/transaction/unit-of-work.ts'
import type { TransactionScope } from '../../../../../core/transaction/scope.ts'
import {
  changeWatch,
  watchesActivity,
  type ActiveWatch,
  type WatchChange,
} from '../../../domain/subscription/repository-watch.ts'

type Dependencies = {
  unitOfWork: UnitOfWork
  canRead(scope: TransactionScope, repositoryId: string, subject: string): Promise<boolean>
  read(
    scope: TransactionScope,
    subject: string,
    repositoryId: string,
  ): Promise<ActiveWatch | undefined>
  save(
    scope: TransactionScope,
    subject: string,
    repositoryId: string,
    watch: ActiveWatch | undefined,
  ): void | Promise<void>
  recentClosures(
    scope: TransactionScope,
    repositoryId: string,
    subject: string,
    since: number,
  ): Promise<{ id: string; number: number; occurredAt: number }[]>
}
/** Legacy recent closure projection is retained; notifications use the shared inbox. */
export function manageWatch(
  deps: Dependencies,
  subject: string,
  repositoryId: string,
  change: WatchChange | undefined,
  now: number,
) {
  return deps.unitOfWork.run(async (scope) => {
    if (!(await deps.canRead(scope, repositoryId, subject))) return { status: 'not-found' } as const
    const current = await deps.read(scope, subject, repositoryId)
    const next = changeWatch(current, change, now)
    const recent =
      next && watchesActivity(next, 'issue', 'issue.closed', now)
        ? await deps.recentClosures(scope, repositoryId, subject, next.since)
        : []
    if (next !== current) await deps.save(scope, subject, repositoryId, next)
    return {
      status: 'ok',
      watching: !!next,
      recent,
      policy: next?.policy ?? { mode: 'participating' as const },
    } as const
  })
}
