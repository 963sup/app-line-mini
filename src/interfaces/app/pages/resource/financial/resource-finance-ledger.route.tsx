import { createFileRoute } from '@tanstack/react-router'
import { FinancePage } from './resource-finance.page'

/** Finance 帳表 deep link. */
export const Route = createFileRoute('/_mini-app/finance/ledger')({
  component: () => <FinancePage view="ledger" />,
})
