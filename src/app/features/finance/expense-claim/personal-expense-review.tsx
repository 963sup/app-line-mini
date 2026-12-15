import { formText } from '@/shadcn/lib/form-text'
import * as m from '@/app/i18n/generated/messages.js'
import { useMutation } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '@/app/feedback/failure-text'
import { operateExpenseClaim } from './operation'

/** Submits an explicit approval or rejection through the source contract. */
export function PersonalExpenseReview({
  subject,
  action,
}: {
  subject: string
  action: 'approvePersonal' | 'rejectPersonal'
}) {
  const review = useMutation({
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
