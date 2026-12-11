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

/**
 * Resolve the two source endpoints within the caller's atomic scope before using a Run receipt.
 * Store and Issue creation are provided by their respective owners, not by this policy.
 */
export async function runScopedFollowUp(
  command: FollowUpCommand,
  actor: string,
  destinationIssueId: string,
  ports: {
    readOwner(): Promise<{ canManage: boolean; ownerVersion: number | null } | undefined>
    readRepository(
      id: string,
    ): Promise<{ ownerId: string; ownerGeneration: number; canWrite: boolean } | undefined>
    store(ownership: { sourceGeneration: number; destinationGeneration: number }): FollowUpStore
    readIssue(): Promise<{ repositoryId: string; closeReason: string | null } | undefined>
    createIssue(
      target: {
        repositoryId: string
        ownerId: string
        ownerVersion: number | null
        subject: string
      },
      id: string,
      title: string,
    ): Promise<boolean>
  },
) {
  const [owner, source, destination] = await Promise.all([
    ports.readOwner(),
    ports.readRepository(command.sourceRepositoryId),
    ports.readRepository(command.destinationRepositoryId),
  ])
  if (
    !source ||
    source.ownerId !== command.ownerId ||
    !destination ||
    destination.ownerId !== command.ownerId
  )
    return owner?.canManage
      ? ({ status: 'not-found' } as const)
      : ({ status: 'forbidden' } as const)
  const target = {
    repositoryId: command.destinationRepositoryId,
    ownerId: command.ownerId,
    ownerVersion: owner?.ownerVersion ?? null,
    subject: actor,
  }
  return runFollowUp(
    command,
    actor,
    { canExecute: Boolean(owner?.canManage), destinationWritable: destination.canWrite },
    ports.store({
      sourceGeneration: source.ownerGeneration,
      destinationGeneration: destination.ownerGeneration,
    }),
    ports.readIssue,
    destinationIssueId,
    (id, title) => ports.createIssue(target, id, title),
  )
}
