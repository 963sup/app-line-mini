import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { changeWatch } from '../contracts/notification-public.api.ts'
import type { ActiveWatch, WatchChange } from '../contracts/notification-public.api.ts'

type Dependencies = {
  unitOfWork: UnitOfWork
  canRead: (scope: TransactionScope, repositoryId: string, subject: string) => Promise<boolean>
  read: (
    scope: TransactionScope,
    subject: string,
    repositoryId: string,
  ) => Promise<ActiveWatch | undefined>
  save: (
    scope: TransactionScope,
    subject: string,
    repositoryId: string,
    watch: ActiveWatch | undefined,
  ) => void | Promise<void>
}
/** Read or set the repository notification policy in its authorization transaction. */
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
    if (next !== current) await deps.save(scope, subject, repositoryId, next)
    return {
      status: 'ok',
      watching: !!next && next.policy.mode !== 'ignored',
      since: next?.since ?? current?.since,
      policy: next?.policy ?? { mode: 'participating' as const },
    } as const
  })
}
