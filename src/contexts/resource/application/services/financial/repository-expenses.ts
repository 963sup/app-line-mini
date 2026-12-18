import type {
  ExpenseClaim,
  ExpenseClaimCommand,
  ExpenseClaimReference,
} from '../../../contracts/index.ts'
import type { ExpenseClaimStore } from '../../ports/out/financial/expense-claim-store.ts'
import {
  manageExpenseClaim,
  submitExpenseClaim,
} from '../../commands/financial/manage-expense-claim.ts'
import { summarizeApprovedClaims } from '../../queries/financial/summarize-approved-claims.ts'
import { readExpenseClaims } from '../../queries/financial/read-expense-claims.ts'
import { expenseClaimRepositoryAccess } from './expense-claim-access.ts'

type Location = { ownerId: string; repositoryId: string }
type Repository = Parameters<typeof expenseClaimRepositoryAccess>[0] & { ownerGeneration: number }
export type MajorSubmission = Omit<Extract<ExpenseClaimCommand, { action: 'submit' }>, 'amount'> & {
  amount: string
}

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
    if (command.action === 'submit') {
      if (typeof command.amount === 'string')
        return submitExpenseClaim(
          { ...command, amount: command.amount },
          access,
          store,
          evidenceExists,
        )
      return manageExpenseClaim(
        { ...command, amount: command.amount },
        access,
        store,
        evidenceExists,
      )
    }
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
