import { lazy, Suspense } from 'react'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'
import { ConversationToolsPage } from './conversation-tools-page'

const FinanceWorkspace = lazy(() =>
  import('../../workflows/tools').then(({ FinanceWorkspace }) => ({ default: FinanceWorkspace })),
)
const FinancialOperationsWorkspace = lazy(async () => ({
  default: (await import('../../workflows/finance')).FinancialOperationsWorkspace,
}))
const labels = {
  ledger: '帳表',
  applications: '申請',
  approvals: '審批',
  reconciliation: '對帳',
  budget: '預算',
} as const

/** Five Finance destinations sharing the Points financial operations and existing currency workflows. */
export function FinancePage({ view }: { view: keyof typeof labels }) {
  const session = useMiniAppContext()
  if (!session) return <p>請先登入。</p>
  const subject = session.account.id
  return (
    <section aria-label={labels[view]} className="grid gap-4">
      <h1>{labels[view]}</h1>
      <Suspense fallback={<p role="status">載入 Points 財務…</p>}>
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
      {view === 'applications' && (
        <Suspense fallback={<p role="status">載入本人財務歷史…</p>}>
          <FinancialOperationsWorkspace subject={subject} accounts={[]} mode="history" />
        </Suspense>
      )}
      {view === 'applications' ? (
        <ConversationToolsPage key={subject} view="expenses" />
      ) : view === 'budget' ? null : (
        <Suspense fallback={<p role="status">載入財務資料…</p>}>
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
