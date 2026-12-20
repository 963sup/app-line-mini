import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'

type Apply = () => void

/** Collect every removal plan before staging any write. Exhausted versions abort the whole removal. */
export async function prepareRepositoryAccountRemoval(
  scope: TransactionScope,
  subject: string,
  sources: {
    stars: (scope: TransactionScope, subject: string) => Promise<Apply>
    assignments: (scope: TransactionScope, subject: string) => Promise<{ apply: Apply } | undefined>
    access: (scope: TransactionScope, subject: string) => Promise<Apply | undefined>
  },
) {
  const [removeStars, removeAssignments, removeDirectAccess] = await Promise.all([
    sources.stars(scope, subject),
    sources.assignments(scope, subject),
    sources.access(scope, subject),
  ])
  if (!removeAssignments || !removeDirectAccess) return
  return {
    apply() {
      removeDirectAccess()
      removeStars()
      removeAssignments.apply()
    },
  }
}
