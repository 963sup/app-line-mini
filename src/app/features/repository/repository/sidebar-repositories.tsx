import { useForm } from '@tanstack/react-form'
import { Plus } from 'lucide-react'
import { Button } from '../../../../shadcn/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../../../../shadcn/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '../../../../shadcn/components/ui/field'
import { Input } from '../../../../shadcn/components/ui/input'
import { failureText } from '@/app/feedback/failure-text'
import { useRepositoryList } from './repository-directory'
import { useId, useState, type ReactElement } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { repositoryListOptions, writeRepository } from './repository-queries'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupAction,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  useSidebar,
} from '../../../../shadcn/components/ui/sidebar'

export function SidebarRepositories({
  ownerId,
  ownerName,
  subject,
  renderLink,
  listLink,
  openRepository,
}: {
  ownerId: string
  ownerName: string
  subject: string
  renderLink: (id: string) => ReactElement
  listLink: ReactElement
  openRepository: (id: string) => Promise<void>
}) {
  const client = useQueryClient()
  const { setOpenMobile } = useSidebar()
  const fieldId = useId()
  const options = repositoryListOptions(subject, ownerId)
  const { data, error, isError, refetch } = useRepositoryList(subject, ownerId)
  const allowed = ownerId === subject || (!isError && data?.canCreate === true)
  const [creating, setCreating] = useState(false)
  const change = useMutation({
    mutationFn: (name: string) => writeRepository(ownerId, subject, { action: 'create', name }),
    onSuccess: async (repository) => {
      setCreating(false)
      form.reset()
      if (ownerId !== subject) await client.invalidateQueries({ queryKey: options.queryKey })
      if (repository) {
        setOpenMobile(false)
        await openRepository(repository.id)
      }
    },
  })
  const form = useForm({
    defaultValues: { name: '' },
    onSubmit: ({ value }) => {
      if (allowed && !change.isPending) change.mutate(value.name.trim())
    },
  })
  const busy = change.isPending

  if (data === null) return null
  return (
    <SidebarGroup aria-label="程式庫">
      <SidebarGroupLabel render={listLink}>程式庫</SidebarGroupLabel>
      {isError && (
        <p role="alert">
          {failureText(error)}{' '}
          <Button type="button" onClick={() => void refetch()}>
            重試
          </Button>
        </p>
      )}
      <SidebarMenu>
        {data?.repositories.map((entry) => (
          <SidebarMenuItem key={entry.id}>
            <SidebarMenuButton render={renderLink(entry.id)}>{entry.name}</SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
      {allowed && (
        <Dialog
          open={creating}
          onOpenChange={(next) => {
            if (busy) return
            if (next) change.reset()
            else form.reset()
            setCreating(next)
          }}
        >
          {data?.repositories.length === 0 ? (
            <DialogTrigger
              render={
                <Button
                  size="sm"
                  variant="ghost"
                  className="w-fit justify-start"
                  aria-label="建立程式庫"
                />
              }
            >
              <Plus />
              建立第一個程式庫
            </DialogTrigger>
          ) : (
            <DialogTrigger
              render={
                <SidebarGroupAction
                  aria-label="建立程式庫"
                  title="建立程式庫"
                  className="top-2.5"
                />
              }
            >
              <Plus />
            </DialogTrigger>
          )}
          <DialogContent
            showCloseButton={false}
            initialFocus={() => document.getElementById(fieldId)}
          >
            <DialogHeader>
              <DialogTitle>建立程式庫</DialogTitle>
              <DialogDescription>所屬帳戶：{ownerName}</DialogDescription>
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
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    form.reset()
                    setCreating(false)
                  }}
                >
                  取消
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy ? '建立中…' : '建立程式庫'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </SidebarGroup>
  )
}
