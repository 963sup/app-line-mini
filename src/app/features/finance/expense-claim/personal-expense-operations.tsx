import * as msg from '@/app/i18n/generated/messages.js'
import { useState } from 'react'
import { Button } from '@/shadcn/components/ui/button'
import { contract } from '../../../../contexts/finance/contracts/operations/expense-claim/expense-claim.contract'
import { PersonalExpenseReview } from './personal-expense-review'

const actions = ['approvePersonal', 'rejectPersonal'] as const

/** Select a review action before mounting the corresponding form. */
export function PersonalExpenseOperations({ subject }: { subject: string }) {
  const [action, select] = useState<(typeof actions)[number]>()
  return (
    <div className="grid gap-3">
      <div
        role="group"
        aria-label={msg.personal_approval_operations()}
        className="flex flex-wrap gap-1"
      >
        {actions.map((choice) => (
          <Button
            key={choice}
            variant="outline"
            aria-pressed={action === choice}
            data-operation-id={contract.actions[choice].operationId}
            onClick={() => select(choice)}
          >
            {choice === 'approvePersonal' ? msg.approve() : msg.reject()}
          </Button>
        ))}
      </div>
      {action && <PersonalExpenseReview key={action} subject={subject} action={action} />}
    </div>
  )
}
