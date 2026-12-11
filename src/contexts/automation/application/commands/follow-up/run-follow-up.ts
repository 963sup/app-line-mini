import { matchesFollowUp, type FollowUpCommand } from '../../../domain/follow-up/follow-up.ts'
import type { FollowUpStore } from '../../ports/out/follow-up/follow-up-store.ts'

export async function runFollowUp(
  command: FollowUpCommand,
  actor: string,
  access: { sourceClosed: boolean; destinationWritable: boolean },
  store: FollowUpStore,
  destinationIssueId: string,
  createIssue: (id: string, title: string) => Promise<boolean>,
) {
  if (command.sourceRepositoryId === command.destinationRepositoryId)
    return { status: 'invalid' } as const
  const current = await store.read()
  if (current === null) return { status: 'not-found' } as const
  if (current) {
    return matchesFollowUp(current, command, actor)
      ? ({ status: 'ok', run: current } as const)
      : ({ status: 'conflict' } as const)
  }
  if (command.action === 'read') return { status: 'not-found' } as const
  if (!access.destinationWritable) return { status: 'forbidden' } as const
  if (!access.sourceClosed) return { status: 'conflict' } as const
  if (!(await createIssue(destinationIssueId, command.title)))
    return { status: 'conflict' } as const
  const { action: _action, ...intent } = command
  const run = { ...intent, actor, destinationIssueId }
  store.save(run)
  return { status: 'ok', run } as const
}
