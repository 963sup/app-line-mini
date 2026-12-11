import { createFileRoute } from '@tanstack/react-router'
import { FinancePage } from '../../../../app/pages/tools/finance-page'

/** Finance 帳表 deep link. */
export const Route = createFileRoute('/_mini-app/tools/finance-ledger')({
  component: () => <FinancePage view="ledger" />,
})
