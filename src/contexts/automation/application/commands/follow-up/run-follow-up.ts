import { matchesFollowUp, type FollowUpCommand } from '../../../domain/follow-up/follow-up.ts'
import type { FollowUpStore } from '../../ports/out/follow-up/follow-up-store.ts'

/** The caller resolves both current repository read scopes before exposing a receipt. */
export async function runFollowUp(
  command: FollowUpCommand,
  actor: string,
  access: { canExecute: boolean; destinationWritable: boolean },
  store: FollowUpStore,
  readSourceIssue: () => Promise<{ repositoryId: string; closeReason: string | null } | undefined>,
  destinationIssueId: string,
  createIssue: (id: string, title: string) => Promise<boolean>,
) {
  if (command.sourceRepositoryId === command.destinationRepositoryId)
    return { status: 'invalid' } as const
  const current = await store.read()
  if (current === null)
    return access.canExecute
      ? ({ status: 'not-found' } as const)
      : ({ status: 'forbidden' } as const)
  if (current) {
    if (current.actor !== actor && !access.canExecute) return { status: 'forbidden' } as const
    return matchesFollowUp(current, command, actor)
      ? ({ status: 'ok', run: current } as const)
      : ({ status: 'conflict' } as const)
  }
  if (!access.canExecute) return { status: 'forbidden' } as const
  if (command.action === 'read') return { status: 'not-found' } as const
  const issue = await readSourceIssue()
  if (!issue || issue.repositoryId !== command.sourceRepositoryId)
    return { status: 'not-found' } as const
  if (!access.destinationWritable) return { status: 'forbidden' } as const
  if (issue.closeReason === null) return { status: 'conflict' } as const
  if (!(await createIssue(destinationIssueId, command.title)))
    return { status: 'conflict' } as const
  const { action: _action, ...intent } = command
  const run = { ...intent, actor, destinationIssueId }
  store.save(run)
  return { status: 'ok', run } as const
}
