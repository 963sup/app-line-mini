import { createFileRoute } from '@tanstack/react-router'
import { FinanceReviewPage } from '../../../../app/pages/tools/finance-review-page'

/** Independent finance review deep link; reporting retains its existing URL. */
export const Route = createFileRoute('/_mini-app/tools/expense-review')({
  component: FinanceReviewPage,
})
