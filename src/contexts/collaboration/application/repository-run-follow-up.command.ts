import type { Issue } from '../domain/repository-issue-detail.entity.ts'
import { matchesFollowUp } from '../domain/repository-issue-follow-up.service.ts'
import type { FollowUpCommand } from '../domain/repository-issue-follow-up.service.ts'
import type { FollowUpStore } from '../ports/outbound/repository-follow-up-store.out-port.ts'

/**
 * Resolve the two source endpoints within the caller's atomic scope before using a Run receipt.
 * Commit a new receipt with the destination Issue, or reread the original result without writes.
 */
export async function runScopedFollowUp(
  command: FollowUpCommand,
  actor: string,
  destinationIssueId: string,
  ports: {
    readOwner: () => Promise<{ canManage: boolean; ownerVersion: number | null } | undefined>
    readRepository: (
      id: string,
    ) => Promise<{ ownerId: string; ownerGeneration: number; canWrite: boolean } | undefined>
    store: (ownership: { sourceGeneration: number; destinationGeneration: number }) => FollowUpStore
    readIssue: () => Promise<Pick<Issue, 'repositoryId' | 'closeReason'> | undefined>
    createIssue: (
      target: {
        repositoryId: string
        ownerId: string
        ownerVersion: number | null
        subject: string
      },
      id: string,
      title: string,
    ) => Promise<boolean>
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
  const store = ports.store({
    sourceGeneration: source.ownerGeneration,
    destinationGeneration: destination.ownerGeneration,
  })
  if (command.sourceRepositoryId === command.destinationRepositoryId)
    return { status: 'invalid' } as const
  const current = await store.read()
  if (current === null)
    return owner?.canManage
      ? ({ status: 'not-found' } as const)
      : ({ status: 'forbidden' } as const)
  if (current) {
    if (current.actor !== actor && !owner?.canManage) return { status: 'forbidden' } as const
    return matchesFollowUp(current, command, actor)
      ? ({ status: 'ok', run: current } as const)
      : ({ status: 'conflict' } as const)
  }
  if (!owner?.canManage) return { status: 'forbidden' } as const
  if (command.action === 'read') return { status: 'not-found' } as const
  const issue = await ports.readIssue()
  if (!issue || issue.repositoryId !== command.sourceRepositoryId)
    return { status: 'not-found' } as const
  if (!destination.canWrite) return { status: 'forbidden' } as const
  if (issue.closeReason === null) return { status: 'conflict' } as const
  if (!(await ports.createIssue(target, destinationIssueId, command.title)))
    return { status: 'conflict' } as const
  const { action: _action, ...intent } = command
  const run = { ...intent, actor, destinationIssueId }
  store.save(run)
  return { status: 'ok', run } as const
}
