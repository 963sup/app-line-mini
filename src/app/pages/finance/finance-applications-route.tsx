import { createFileRoute } from '@tanstack/react-router'
import { FinancePage } from './finance-page'

/** Finance 申請 deep link. */
export const Route = createFileRoute('/_mini-app/finance/applications')({
  component: () => <FinancePage view="applications" />,
})
