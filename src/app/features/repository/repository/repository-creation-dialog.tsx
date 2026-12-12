import { useForm } from '@tanstack/react-form'
import { useId } from 'react'
import { Button } from '@/shadcn/components/ui/button'
import {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shadcn/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/shadcn/components/ui/field'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '@/app/feedback/failure-text'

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
        <DialogTitle>建立程式庫</DialogTitle>
        <DialogDescription>
          {ownerName ? `所屬帳戶：${ownerName}` : '輸入新程式庫的名稱。'}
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
            onSubmit: ({ value }) => (value.trim() ? undefined : '請輸入程式庫名稱。'),
          }}
          children={(field) => (
            <Field data-invalid={field.state.meta.errors.length > 0}>
              <FieldLabel htmlFor={fieldId}>程式庫名稱</FieldLabel>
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
        {error != null && (
          <p role="alert" className="text-sm text-destructive">
            {failureText(error)}
          </p>
        )}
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
            取消
          </Button>
          <Button size="sm" variant="default" type="submit" disabled={busy}>
            {busy ? '建立中…' : '建立程式庫'}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
