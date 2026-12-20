import { formText } from '@/interfaces/shadcn/lib/form-text'
import { useMutation } from '@tanstack/react-query'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { operateExpenseClaim } from './finance-operate-expense-claim.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useState } from 'react'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { expenseClaimContract } from '../../../../../contexts/operations/contracts/resource-expense-claim-expense-claim.contract'

const actions = ['approvePersonal', 'rejectPersonal'] as const

/** Select a review action before mounting the corresponding form. */
export function PersonalExpenseOperations({ subject }: { subject: string }) {
  const [action, select] = useState<(typeof actions)[number]>()
  return (
    <div className="grid gap-3">
      <div
        role="group"
        aria-label={m.personal_approval_operations()}
        className="flex flex-wrap gap-1"
      >
        {actions.map((choice) => (
          <Button
            key={choice}
            variant="outline"
            aria-pressed={action === choice}
            data-operation-id={expenseClaimContract.actions[choice].operationId}
            onClick={() => select(choice)}
          >
            {choice === 'approvePersonal' ? m.approve() : m.reject()}
          </Button>
        ))}
      </div>
      {action && <PersonalExpenseReview key={action} subject={subject} action={action} />}
    </div>
  )
}

/** Submits an explicit approval or rejection through the source contract. */
function PersonalExpenseReview({
  subject,
  action,
}: {
  subject: string
  action: 'approvePersonal' | 'rejectPersonal'
}) {
  const review = useMutation({
    networkMode: 'always',
    mutationFn: (command: { id: string; submitter: string; version: number }) =>
      operateExpenseClaim({
        action,
        expectedSubject: subject,
        ...command,
      }),
  })
  const record = review.data && 'record' in review.data ? review.data.record : undefined
  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        review.mutate({
          id: formText(data.get('id')).trim(),
          submitter: formText(data.get('submitter')).trim(),
          version: Number(data.get('version')),
        })
      }}
    >
      <p>{m.claim_review_input()}</p>
      <fieldset disabled={review.isPending} className="grid gap-2">
        <label>
          {m.application_id()}
          <Input name="id" required />
        </label>
        <label>
          {m.claimant_id()}
          <Input name="submitter" required />
        </label>
        <label>
          {m.application_version()}
          <Input name="version" type="number" min={1} step={1} required />
        </label>
        <Button type="submit">
          {action === 'approvePersonal' ? m.approve_application() : m.reject_application()}
        </Button>
      </fieldset>
      {review.isError && <p role="alert">{failureText(review.error)}</p>}
      {review.isSuccess && (
        <p role="status">
          {m.review_submitted()}
          {record ? '：' + record.state + m.version_suffix({ version: record.version }) : ''}。
        </p>
      )}
    </form>
  )
}
