import { lazy, Suspense } from 'react'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'

const FinanceReview = lazy(() =>
  import('../../workflows/tools').then(({ FinanceReview }) => ({ default: FinanceReview })),
)

/** Mounts review operations only for the current authenticated workspace. */
export function FinanceReviewPage() {
  const session = useMiniAppContext()
  if (!session) return <p>請先登入。</p>
  const subject = session.account.id
  return (
    <Suspense fallback={<p role="status">載入核銷…</p>}>
      <FinanceReview
        key={subject}
        subject={subject}
        owners={session.resourceOwners}
        defaultOwner={session.selected?.id ?? subject}
      />
    </Suspense>
  )
}
