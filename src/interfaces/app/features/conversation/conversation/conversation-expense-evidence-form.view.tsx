import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '@/interfaces/shadcn/components/ui/button'

/** Use the Repository's version picker to fix the receipt before starting formal review. */
export function ExpenseEvidenceForm({
  evidencePicker,
  pending,
  submit,
}: {
  evidencePicker: ReactNode
  pending: boolean
  submit: (evidence: { fileId: string; revisionId: string }) => void
}) {
  const [open, setOpen] = useState(false)
  if (!open)
    return (
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        {m.add_evidence()}
      </Button>
    )
  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        const fileId = fields.get('fileId')
        const revisionId = fields.get('revisionId')
        if (typeof fileId === 'string' && fileId && typeof revisionId === 'string' && revisionId)
          submit({ fileId, revisionId })
      }}
    >
      {evidencePicker}
      <Button type="submit" size="sm" disabled={pending}>
        {m.pin_evidence_submit()}
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>
        {m.back()}
      </Button>
    </form>
  )
}
