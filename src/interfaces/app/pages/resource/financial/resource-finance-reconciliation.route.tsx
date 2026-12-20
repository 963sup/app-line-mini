import { createFileRoute } from '@tanstack/react-router'
import { FinancePage } from './resource-finance.page'

/** Finance 對帳 deep link. */
export const Route = createFileRoute('/_mini-app/finance/reconciliation')({
  component: () => <FinancePage view="reconciliation" />,
})
