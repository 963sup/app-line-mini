import { createFileRoute } from '@tanstack/react-router'
import { FinancePage } from '../../../../app/pages/tools/finance-page'

/** Finance 審批 deep link. */
export const Route = createFileRoute('/_mini-app/tools/finance-approvals')({
  component: () => <FinancePage view="approvals" />,
})
