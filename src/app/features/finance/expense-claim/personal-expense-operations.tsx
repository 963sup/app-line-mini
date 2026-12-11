import { useState } from 'react'
import { Button } from '@/shadcn/components/ui/button'
import { contract } from '../../../../contexts/finance/contracts/operations/expense-claim/expense-claim.contract'
import { PersonalExpenseReview } from './expense-lookup'
import { UserExpenses, type UserExpenseAction } from './user-expenses'

const labels = {
  personal: '查閱',
  createDraft: '建立草稿',
  updateDraft: '更新草稿',
  attachReceipt: '附收據',
  submitPersonal: '申報',
  approvePersonal: '批准',
  rejectPersonal: '拒絕',
} satisfies Record<UserExpenseAction | 'approvePersonal' | 'rejectPersonal', string>

/** Selects the source operation before mounting its form or query. */
export function PersonalExpenseOperations({
  subject,
  review,
}: {
  subject: string
  review?: boolean
}) {
  const [action, select] = useState<keyof typeof labels>()
  const choices = (Object.keys(labels) as (keyof typeof labels)[]).filter(
    (choice) => (choice === 'approvePersonal' || choice === 'rejectPersonal') === !!review,
  )
  return (
    <div className="grid gap-3">
      <div
        role="group"
        aria-label={review ? '個人審批操作' : '個人申請操作'}
        className="flex flex-wrap gap-1"
      >
        {choices.map((choice) => (
          <Button
            key={choice}
            variant="outline"
            aria-pressed={action === choice}
            data-operation-id={contract.actions[choice].operationId}
            onClick={() => select(choice)}
          >
            {labels[choice]}
          </Button>
        ))}
      </div>
      {action &&
        (action === 'approvePersonal' || action === 'rejectPersonal' ? (
          <PersonalExpenseReview key={action} subject={subject} action={action} />
        ) : (
          <UserExpenses key={action} subject={subject} operation={action} />
        ))}
    </div>
  )
}
