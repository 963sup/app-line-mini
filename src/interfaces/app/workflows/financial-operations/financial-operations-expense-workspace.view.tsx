import * as m from '@/interfaces/app/i18n/generated/messages.js'
import {
  ExpenseSummary,
  PersonalExpenseOperations,
  RepositoryExpenseClaims,
  UserExpenses,
} from '../../features/finance/expense-claim/finance-expense-claim.entry'
import { RepositorySourceScope } from '../repository/repository-public.entry'

/** Composes the source features for the ledger, approval and reconciliation journeys. */
export function FinanceWorkspace({
  view,
  subject,
  owners,
  defaultOwner,
}: {
  view: 'ledger' | 'approvals' | 'reconciliation'
  subject: string
  owners: ReadonlyArray<{ id: string; name: string }>
  defaultOwner: string
}) {
  return (
    <>
      {view === 'approvals' && (
        <section aria-label={m.personal_approvals()} className="ui-panel grid gap-3">
          <h2>{m.personal_approvals()}</h2>
          <PersonalExpenseOperations key={subject} subject={subject} />
        </section>
      )}
      {view === 'reconciliation' && (
        <>
          <UserExpenses key={subject} subject={subject} mode="progress" />
          <p>{m.claim_progress_only()}</p>
        </>
      )}
      <RepositorySourceScope
        key={JSON.stringify([subject, view, defaultOwner])}
        subject={subject}
        owners={owners}
        defaultOwner={defaultOwner}
        label={
          view === 'ledger' ? m.ledger() : view === 'approvals' ? m.approvals() : m.reconciliation()
        }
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
