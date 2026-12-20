import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'

/** Resolve the actor's locator only. Every protected transaction must reauthorize. */
export async function readRepositoryOperationScope(
  subject: string,
  intent: { subject: string; repositoryId: string },
  read: (
    subject: string,
    id: string,
  ) => Promise<
    | {
        ownerId: string
        ownerVersion: number | null
        ownerGeneration: number
        canManage: boolean
        canMaintain: boolean
        archived: boolean
      }
    | undefined
  >,
) {
  if (!matchesRequiredSubject(subject, intent.subject)) return { status: 'forbidden' } as const
  const access = await read(subject, intent.repositoryId)
  if (!access) return { status: 'not-found' } as const
  const { ownerId, ownerVersion, ownerGeneration, canManage, canMaintain, archived } = access
  return {
    status: 'ok',
    canManage,
    canMaintain,
    archived,
    scope: {
      repositoryId: intent.repositoryId,
      subject,
      ownerId,
      ownerVersion,
      ownerGeneration,
    },
  } as const
}

type ScopeResult = Awaited<ReturnType<typeof readRepositoryOperationScope>>

/** A rejected locator never initializes a scoped reader or writer. The named use case still owns its role check. */
export async function withRepositoryAccess<TResult>(
  pending: Promise<ScopeResult>,
  use: (access: Extract<ScopeResult, { status: 'ok' }>) => Promise<TResult>,
) {
  const access = await pending
  if (access.status !== 'ok') return access
  return use(access)
}
