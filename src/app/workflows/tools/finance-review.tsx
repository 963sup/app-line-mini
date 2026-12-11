import {
  PersonalExpenseOperations,
  RepositoryExpenseClaims,
} from '../../features/finance/expense-claim'
import { RepositoryToolScope } from './repository-tool-scope'

/** Composes existing personal and repository review operations, without submission forms. */
export function FinanceReview({
  subject,
  owners,
  defaultOwner,
}: {
  subject: string
  owners: readonly { id: string; name: string }[]
  defaultOwner: string
}) {
  return (
    <>
      <section aria-label="個人申報核銷" className="grid gap-3">
        <h2>個人申報核銷</h2>
        <PersonalExpenseOperations key={subject} subject={subject} review />
      </section>
      <RepositoryToolScope
        key={JSON.stringify([subject, defaultOwner])}
        subject={subject}
        owners={owners}
        defaultOwner={defaultOwner}
        label="核銷"
        render={(scope) => <RepositoryExpenseClaims scope={scope} mode="review" />}
      />
    </>
  )
}
