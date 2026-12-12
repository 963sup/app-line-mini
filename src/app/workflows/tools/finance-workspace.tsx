import {
  ExpenseSummary,
  PersonalExpenseOperations,
  RepositoryExpenseClaims,
  UserExpenses,
} from '../../features/finance/expense-claim'
import { RepositoryToolScope } from './repository-tool-scope'

/** Composes the source features for the ledger, approval and reconciliation journeys. */
export function FinanceWorkspace({
  view,
  subject,
  owners,
  defaultOwner,
}: {
  view: 'ledger' | 'approvals' | 'reconciliation'
  subject: string
  owners: readonly { id: string; name: string }[]
  defaultOwner: string
}) {
  return (
    <>
      {view === 'approvals' && (
        <section aria-label="個人審批" className="ui-panel grid gap-3">
          <h2>個人審批</h2>
          <PersonalExpenseOperations key={subject} subject={subject} review />
        </section>
      )}
      {view === 'reconciliation' && (
        <>
          <UserExpenses key={subject} subject={subject} mode="progress" />
          <p>目前僅提供申請與審批進度；實付及正式對帳尚未實作。</p>
        </>
      )}
      <RepositoryToolScope
        key={JSON.stringify([subject, view, defaultOwner])}
        subject={subject}
        owners={owners}
        defaultOwner={defaultOwner}
        label={view === 'ledger' ? '帳表' : view === 'approvals' ? '審批' : '對帳'}
        render={(scope) =>
          view === 'ledger' ? (
            <ExpenseSummary scope={scope} />
          ) : (
            <RepositoryExpenseClaims
              scope={scope}
              mode={view === 'approvals' ? 'review' : 'progress'}
            />
          )
        }
      />
    </>
  )
}
