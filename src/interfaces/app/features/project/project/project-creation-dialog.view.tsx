import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Alert, AlertDescription } from '@/interfaces/shadcn/components/ui/alert'
import { Spinner } from '@/interfaces/shadcn/components/ui/spinner'
import { useId } from 'react'
import { useForm } from '@tanstack/react-form'
import { Button } from '../../../../shadcn/components/ui/button'
import {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../../shadcn/components/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '../../../../shadcn/components/ui/field'
import { Input } from '../../../../shadcn/components/ui/input'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'

export default function ProjectCreationDialog({
  sidebarOwner,
  saving,
  retryTitle,
  error,
  rejected,
  submit,
  close,
}: {
  sidebarOwner?: string
  saving: boolean
  retryTitle?: string
  error: unknown
  rejected?: string
  submit: (title: string) => void
  close: () => void
}) {
  const fieldId = useId()
  const form = useForm({
    defaultValues: { title: retryTitle ?? '' },
    onSubmit: ({ value }) => {
      if (!saving) submit(value.title.trim())
    },
  })
  return (
    <DialogContent showCloseButton={false} initialFocus={() => document.getElementById(fieldId)}>
      <DialogHeader>
        <DialogTitle>{m.create_project()}</DialogTitle>
        <DialogDescription>
          {sidebarOwner
            ? m.owner_account_named({ name: sidebarOwner })
            : m.create_project_current_account()}
        </DialogDescription>
      </DialogHeader>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        <FieldGroup>
          <form.Field
            name="title"
            validators={{
              onSubmit: ({ value }) => (value.trim() ? undefined : m.validation_project_name()),
            }}
            children={(field) => (
              <Field data-invalid={field.state.meta.errors.length > 0}>
                <FieldLabel htmlFor={fieldId}>{m.project_name()}</FieldLabel>
                <Input
                  id={fieldId}
                  name={field.name}
                  maxLength={512}
                  required
                  value={field.state.value}
                  disabled={saving || retryTitle !== undefined}
                  onBlur={field.handleBlur}
                  onChange={(event) => field.handleChange(event.target.value)}
                  aria-invalid={field.state.meta.errors.length > 0}
                />
                <FieldError>{field.state.meta.errors[0]}</FieldError>
              </Field>
            )}
          />
          {(error || rejected) && (
            <Alert variant="destructive">
              <AlertDescription>
                {error ? failureText(error) : rejected}
                {retryTitle !== undefined && m.retry_same_request_suffix()}
              </AlertDescription>
            </Alert>
          )}
        </FieldGroup>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={saving} onClick={close}>
            {retryTitle !== undefined ? m.confirm_later() : m.cancel()}
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Spinner data-icon="inline-start" aria-hidden="true" />}
            {saving
              ? m.creating()
              : retryTitle !== undefined
                ? m.confirm_creation_result()
                : m.create_project()}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
