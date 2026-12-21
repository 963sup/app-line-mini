import type {
  ExpenseClaim,
  ExpenseClaimCommand,
  ExpenseClaimReference,
} from '../contracts/resource-public.api.ts'
import type { ExpenseClaimStore } from '../ports/outbound/resource-expense-claim-store.out-port.ts'
import { manageExpenseClaim } from './resource-manage-expense-claim.command.ts'
import type { MajorSubmission } from './resource-manage-expense-claim.command.ts'
import { summarizeApprovedClaims } from './resource-summarize-approved-claims.query.ts'
import { readExpenseClaims } from './resource-read-expense-claims.query.ts'
import { expenseClaimRepositoryAccess } from './resource-expense-claim-access.service.ts'

type Location = { ownerId: string; repositoryId: string }
type Repository = Parameters<typeof expenseClaimRepositoryAccess>[0] & { ownerGeneration: number }

/** All capabilities refer to one attempt. Never consult a claim or evidence across an owner change. */
export function repositoryExpenses(
  subject: string,
  ports: {
    repository: (id: string) => Promise<Repository | undefined>
    store: (ref: Location & { id: string }, generation: number) => ExpenseClaimStore
    list: (
      ref: Location & { ownerGeneration: number },
      cursor?: string,
    ) => ReturnType<Parameters<typeof readExpenseClaims>[1]>
    evidence: (repositoryId: string, ref: ExpenseClaim['evidence']) => Promise<boolean>
  },
) {
  async function resolve({ ownerId, repositoryId }: Location) {
    const repository = await ports.repository(repositoryId)
    if (!repository || repository.ownerId !== ownerId) return
    return {
      access: expenseClaimRepositoryAccess(repository, subject),
      ownerGeneration: repository.ownerGeneration,
      evidenceExists: (ref: ExpenseClaim['evidence']) => ports.evidence(repositoryId, ref),
    }
  }

  async function operate(command: ExpenseClaimCommand | MajorSubmission) {
    const { repositoryId, ownerId, id } = command
    if (repositoryId === undefined) return { status: 'not-found' } as const
    const scope = await resolve({ ownerId, repositoryId })
    if (!scope) return { status: 'not-found' } as const
    const { access, ownerGeneration, evidenceExists } = scope
    const store = ports.store({ repositoryId, ownerId, id }, ownerGeneration)
    return manageExpenseClaim(command, access, store, evidenceExists)
  }

  async function summary(references: ReadonlyArray<ExpenseClaimReference>) {
    const totals = await summarizeApprovedClaims(references, async (ref) => {
      const result = await operate({ ...ref, action: 'read' })
      if (result.status === 'ok') return result.record
    })
    return { status: 'ok', totals } as const
  }

  async function list({ ownerId, repositoryId, cursor }: Location & { cursor?: string }) {
    const scope = await resolve({ ownerId, repositoryId })
    if (!scope) return { status: 'not-found' } as const
    const { access, ownerGeneration, evidenceExists } = scope
    return readExpenseClaims(
      access,
      () => ports.list({ ownerId, repositoryId, ownerGeneration }, cursor),
      evidenceExists,
    )
  }

  return { operate, list, summary }
}
