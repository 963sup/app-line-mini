import { createFileRoute } from '@tanstack/react-router'
import { FinancePage } from './resource-finance.page'

/** Finance 申請 deep link. */
export const Route = createFileRoute('/_mini-app/finance/applications')({
  component: () => <FinancePage view="applications" />,
})
