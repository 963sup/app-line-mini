import { lazy, Suspense } from 'react'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'
import { ConversationToolsPage } from './conversation-tools-page'

const FinanceWorkspace = lazy(() =>
  import('../../workflows/tools').then(({ FinanceWorkspace }) => ({ default: FinanceWorkspace })),
)
const labels = {
  ledger: '帳表',
  applications: '申請',
  approvals: '審批',
  reconciliation: '對帳',
  budget: '預算',
} as const

/** Five distinct Finance destinations; unavailable capabilities are explicitly identified. */
export function FinancePage({ view }: { view: keyof typeof labels }) {
  const session = useMiniAppContext()
  if (!session) return <p>請先登入。</p>
  const subject = session.account.id
  return (
    <section aria-label={labels[view]} className="grid gap-4">
      <h1>{labels[view]}</h1>
      {view === 'applications' ? (
        <ConversationToolsPage key={subject} view="expenses" />
      ) : view === 'budget' ? (
        <p className="ui-panel text-sm text-muted-foreground">
          預算管理尚未實作。待確認預算責任範圍、期間、幣別與批准規則後接入正式操作。
        </p>
      ) : (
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
