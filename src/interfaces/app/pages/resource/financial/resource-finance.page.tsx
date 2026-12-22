import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Suspense, lazy } from 'react'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'
import { ConfirmedWorkTool } from '../../../widgets/confirmed-work/confirmed-work-public.entry'
import { PersonalFinancialHistory } from '../../../features/finance/disbursement/finance-disbursement.entry'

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
const screens = {
  ledger: { label: m.ledger, mode: 'ledger' },
  applications: { label: m.applications, mode: 'request' },
  approvals: { label: m.approvals, mode: 'review-and-reward' },
  reconciliation: { label: m.reconciliation, mode: 'reconcile' },
  budget: { label: m.budget, mode: 'all-budget' },
} as const

/** Five Finance destinations sharing the Points financial operations and existing currency workflows. */
export function FinancePage({ view }: { view: keyof typeof screens }) {
  const session = useMiniAppContext()
  if (!session) return <p>{m.sign_in_required()}</p>
  const subject = session.account.id
  const { label, mode } = screens[view]
  // Do not accept a scope that would be discarded when the account directory finishes loading.
  const resolvingAccount = session.directory?.isPending || session.directory?.isPlaceholderData
  return (
    <section aria-label={label()} className="grid gap-4">
      <h1>{label()}</h1>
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
            mode={mode}
          />
        </Suspense>
      )}
      {view === 'applications' && (
        <Suspense fallback={<p role="status">{m.loading_personal_history()}</p>}>
          <PersonalFinancialHistory subject={subject} />
        </Suspense>
      )}
      {view === 'applications' ? (
        <ConfirmedWorkTool
          key={subject}
          view="expenses"
          scope={{
            subject,
            owners: session.resourceOwners,
            selectedOwnerId: session.selected?.id,
          }}
        />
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
