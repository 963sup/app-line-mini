import { createFileRoute } from '@tanstack/react-router'
import { FinancePage } from '../../../../app/pages/tools/finance-page'

/** Finance 預算 deep link. */
export const Route = createFileRoute('/_mini-app/tools/finance-budget')({
  component: () => <FinancePage view="budget" />,
})
