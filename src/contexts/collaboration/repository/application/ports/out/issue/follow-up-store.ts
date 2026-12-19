import type { FollowUpRun } from '../../../../domain/issue/follow-up.ts'

/** These operations must share the transaction with source validation and destination Issue creation. */
export interface FollowUpStore {
  /** Null means the intent was used before an ownership change at either repository. */
  read: () => Promise<FollowUpRun | null | undefined>
  save: (run: FollowUpRun) => void
}
