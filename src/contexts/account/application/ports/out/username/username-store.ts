import type {
  UsernameReceipt,
  UsernameState,
  UsernameTarget,
} from '../../../../domain/username/username.ts'
import type { OwnershipFacts } from '../../../../../relationship/contracts/index.ts'

/** All reads and staged writes share one transaction attempt. Missing bindings mean confirmed vacancy. */
export interface UsernameStore {
  account: (
    target: UsernameTarget,
  ) => Promise<{ current: UsernameState; ownership?: OwnershipFacts } | undefined>
  binding: (name: string) => Promise<UsernameTarget | null>
  receipt: (subject: string, requestId: string) => Promise<UsernameReceipt | undefined>
  reserve: (name: string, target: UsernameTarget) => void
  update: (target: UsernameTarget, current: UsernameState) => void
  record: (subject: string, requestId: string, receipt: UsernameReceipt) => void
}
