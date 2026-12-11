import { createFileRoute } from '@tanstack/react-router'
import { FinancePage } from '../../../../app/pages/tools/finance-page'

/** Finance 申請 deep link. */
export const Route = createFileRoute('/_mini-app/tools/finance-applications')({
  component: () => <FinancePage view="applications" />,
})
