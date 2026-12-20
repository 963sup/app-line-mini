import type { TransactionScope } from './transaction-scope.core.ts'

/**
 * Execute one atomic consistency boundary; a successful result is returned only after commit.
 * The adapter may replay work with a fresh scope. Work must not retain the scope or
 * produce irreversible external effects. A rejected callback aborts all staged writes.
 */
export interface UnitOfWork {
  run: <T>(work: (scope: TransactionScope) => Promise<T>) => Promise<T>
}
