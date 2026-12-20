import { createFileRoute } from '@tanstack/react-router'
import { FinancePage } from './resource-finance.page'

/** Finance 預算 deep link. */
export const Route = createFileRoute('/_mini-app/finance/budget')({
  component: () => <FinancePage view="budget" />,
})
