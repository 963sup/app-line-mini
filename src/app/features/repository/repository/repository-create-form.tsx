import { useForm } from '@tanstack/react-form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState, type ReactElement, type ReactNode } from 'react'
import { Button } from '@/shadcn/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shadcn/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/shadcn/components/ui/field'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '@/app/feedback/failure-text'
import { repositoryListOptions, writeRepository } from './repository-queries'

export function RepositoryCreateForm({
  ownerId,
  ownerName,
  subject,
  trigger,
  label,
  initialOpen = false,
  onDismiss,
  onCreated,
}: {
  ownerId: string
  ownerName?: string
  subject: string
  trigger: ReactElement
  label: ReactNode
  initialOpen?: boolean
  onDismiss?: () => void
  onCreated?: (id: string) => Promise<void>
}) {
  const client = useQueryClient()
  const fieldId = useId()
  const options = repositoryListOptions(subject, ownerId)
  const [creating, setCreating] = useState(initialOpen)
  const change = useMutation({
    mutationFn: (name: string) => writeRepository(ownerId, subject, { action: 'create', name }),
    onSuccess: async (repository) => {
      setCreating(false)
      onDismiss?.()
      form.reset()
      if (ownerId !== subject) await client.invalidateQueries({ queryKey: options.queryKey })
      if (repository) {
        await onCreated?.(repository.id)
      }
    },
  })
  const form = useForm({
    defaultValues: { name: '' },
    onSubmit: ({ value }) => {
      if (!change.isPending) change.mutate(value.name.trim())
    },
  })
  const busy = change.isPending

  return (
    <Dialog
      open={creating}
      onOpenChange={(next) => {
        if (busy) return
        if (next) change.reset()
        else {
          form.reset()
          onDismiss?.()
        }
        setCreating(next)
      }}
    >
      <DialogTrigger render={trigger}>{label}</DialogTrigger>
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
          {change.isError && (
            <p role="alert" className="text-sm text-destructive">
              {failureText(change.error)}
            </p>
          )}
          <DialogFooter>
            <Button
              size="sm"
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                form.reset()
                setCreating(false)
                onDismiss?.()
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
    </Dialog>
  )
}
