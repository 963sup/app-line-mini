import * as msg from '@/app/i18n/generated/messages.js'
import { useState } from 'react'
import { Button } from '@/shadcn/components/ui/button'
import { contract } from '../../../../contexts/finance/contracts/operations/expense-claim/expense-claim.contract'
import { PersonalExpenseReview } from './expense-lookup'
import { UserExpenses, type UserExpenseAction } from './user-expenses'

const labels = {
  get personal() {
    return msg.view()
  },
  get createDraft() {
    return msg.create_draft()
  },
  get updateDraft() {
    return msg.label_update_draft()
  },
  get attachReceipt() {
    return msg.label_attach_receipt()
  },
  get submitPersonal() {
    return msg.label_submit_claim()
  },
  get approvePersonal() {
    return msg.approve()
  },
  get rejectPersonal() {
    return msg.reject()
  },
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
        aria-label={
          review ? msg.personal_approval_operations() : msg.personal_application_operations()
        }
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
