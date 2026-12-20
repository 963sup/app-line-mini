import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Suspense, lazy } from 'react'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'
import { ConfirmedWorkPage } from '../../repository/conversation/repository-confirmed-work.page'

const FinanceWorkspace = lazy(() =>
  import('../../../workflows/financial-operations/financial-operations-public.entry').then(
    ({ FinanceWorkspace: FinanceWorkspaceComponent }) => ({
      default: FinanceWorkspaceComponent,
    }),
  ),
)
const FinancialOperationsWorkspace = lazy(async () => ({
  default: (
    await import('../../../workflows/financial-operations/financial-operations-public.entry')
  ).FinancialOperationsWorkspace,
}))
const labels = {
  get ledger() {
    return m.ledger()
  },
  get applications() {
    return m.applications()
  },
  get approvals() {
    return m.approvals()
  },
  get reconciliation() {
    return m.reconciliation()
  },
  get budget() {
    return m.budget()
  },
} as const

/** Five Finance destinations sharing the Points financial operations and existing currency workflows. */
export function FinancePage({ view }: { view: keyof typeof labels }) {
  const session = useMiniAppContext()
  if (!session) return <p>{m.sign_in_required()}</p>
  const subject = session.account.id
  // Do not accept a scope that would be discarded when the account directory finishes loading.
  const resolvingAccount = session.directory?.isPending || session.directory?.isPlaceholderData
  return (
    <section aria-label={labels[view]} className="grid gap-4">
      <h1>{labels[view]}</h1>
      {resolvingAccount ? (
        <p role="status">{m.loading_points_finance()}</p>
      ) : (
        <Suspense fallback={<p role="status">{m.loading_points_finance()}</p>}>
          <FinancialOperationsWorkspace
            key={JSON.stringify([subject, session.selected?.id, view])}
            subject={subject}
            accounts={
              session.directory?.data?.state === 'ready' ? session.directory.data.accounts : []
            }
            defaultAccount={session.selected?.id}
            mode={
              view === 'budget'
                ? 'all-budget'
                : view === 'applications'
                  ? 'request'
                  : view === 'approvals'
                    ? 'review-and-reward'
                    : view === 'reconciliation'
                      ? 'reconcile'
                      : 'ledger'
            }
          />
        </Suspense>
      )}
      {view === 'applications' && (
        <Suspense fallback={<p role="status">{m.loading_financial_history()}</p>}>
          <FinancialOperationsWorkspace subject={subject} accounts={[]} mode="history" />
        </Suspense>
      )}
      {view === 'applications' ? (
        <ConfirmedWorkPage key={subject} view="expenses" />
      ) : view === 'budget' ? null : (
        <Suspense fallback={<p role="status">{m.loading_financial_data()}</p>}>
          <FinanceWorkspace
            key={subject + ':' + view}
            view={view}
            subject={subject}
            owners={session.resourceOwners}
            defaultOwner={session.selected?.id ?? subject}
          />
        </Suspense>
      )}
    </section>
  )
}
