import { createFileRoute } from '@tanstack/react-router'
import { FinancePage } from '../../../../app/pages/tools/finance-page'

/** Finance 對帳 deep link. */
export const Route = createFileRoute('/_mini-app/tools/finance-reconciliation')({
  component: () => <FinancePage view="reconciliation" />,
})
