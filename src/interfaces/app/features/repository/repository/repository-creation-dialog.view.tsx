import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useForm } from '@tanstack/react-form'
import { useId } from 'react'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/interfaces/shadcn/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/interfaces/shadcn/components/ui/field'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'

export default function RepositoryCreationDialog({
  ownerName,
  busy,
  error,
  close,
  submit,
}: {
  ownerName?: string
  busy: boolean
  error: unknown
  close: () => void
  submit: (name: string) => void
}) {
  const fieldId = useId()
  const form = useForm({
    defaultValues: { name: '' },
    onSubmit: ({ value }) => {
      if (!busy) submit(value.name.trim())
    },
  })
  return (
    <DialogContent showCloseButton={false} initialFocus={() => document.getElementById(fieldId)}>
      <DialogHeader>
        <DialogTitle>{m.create_repository()}</DialogTitle>
        <DialogDescription>
          {ownerName ? m.owner_account_named({ name: ownerName }) : m.enter_new_repository_name()}
        </DialogDescription>
      </DialogHeader>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        <form.Field
          name="name"
          validators={{
            onSubmit: ({ value }) => (value.trim() ? undefined : m.validation_repository_name()),
          }}
          children={(field) => (
            <Field data-invalid={field.state.meta.errors.length > 0}>
              <FieldLabel htmlFor={fieldId}>{m.repository_name()}</FieldLabel>
              <Input
                id={fieldId}
                name={field.name}
                maxLength={512}
                required
                value={field.state.value}
                disabled={busy}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                aria-invalid={field.state.meta.errors.length > 0}
              />
              <FieldError>{field.state.meta.errors[0]}</FieldError>
            </Field>
          )}
        />
        {error != null && <p role="alert">{failureText(error)}</p>}
        <DialogFooter>
          <Button
            size="sm"
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => {
              close()
            }}
          >
            {m.cancel()}
          </Button>
          <Button size="sm" variant="default" type="submit" disabled={busy}>
            {busy ? m.creating() : m.create_repository()}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
