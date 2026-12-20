import { createFileRoute } from '@tanstack/react-router'
import { FinancePage } from './resource-finance.page'

/** Finance 審批 deep link. */
export const Route = createFileRoute('/_mini-app/finance/approvals')({
  component: () => <FinancePage view="approvals" />,
})
