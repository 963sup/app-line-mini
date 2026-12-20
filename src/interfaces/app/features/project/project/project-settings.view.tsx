import { refreshFamilies } from '../../../query/query-refresh.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/interfaces/shadcn/components/ui/alert-dialog'
import { Alert, AlertDescription } from '@/interfaces/shadcn/components/ui/alert'
import { Field, FieldGroup, FieldLabel } from '@/interfaces/shadcn/components/ui/field'
import { Switch } from '@/interfaces/shadcn/components/ui/switch'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { run as setVisibility } from '../../../../../contexts/collaboration/adapters/inbound/functions/project/project/set-visibility.functions'
import { useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import type { ProjectListEntry } from '../../../../../contexts/collaboration/contracts/project-client.api.ts'
import { submitProjectChange } from '../../../../../contexts/collaboration/adapters/inbound/functions/project/project/manage-project.functions'
import { projectKeys } from '../project-query-keys.model'

export function ProjectSettings({
  project,
  ownerId,
  subject,
  onDeleted,
  linkedRepositories,
}: {
  project: ProjectListEntry
  ownerId: string
  subject: string
  onDeleted: () => void
  linkedRepositories?: ReactNode
}) {
  const client = useQueryClient()
  const titleId = useId()
  const { id, visibility } = project
  const [confirm, setConfirm] = useState(false)
  const cancelDelete = useRef<HTMLButtonElement>(null)
  const publish = useMutation({
    mutationFn: async () => {
      const result = await setVisibility({
        data: {
          subject,
          ownerId,
          id,
          visible: !visibility?.visible,
          version: visibility?.version ?? 0,
        },
      })
      if (result.status !== 'ok') throw result
    },
    onSettled: () => refreshFamilies(client, [projectKeys.list(subject, ownerId)]),
  })
  const change = useMutation({
    mutationFn: async (
      command:
        | { action: 'rename'; title: string }
        | { action: 'delete' }
        | { action: 'close' | 'reopen'; expectedVersion: number },
    ) => {
      const result = await submitProjectChange({
        data: {
          ...command,
          id: project.id,
          subject,
          ...(ownerId === subject ? {} : { organizationId: ownerId }),
        },
      })
      if (result.status !== 'ok') throw result
    },
    onSuccess: (_, command) => {
      if (command.action === 'delete') {
        setConfirm(false)
        onDeleted()
      }
    },
    onSettled: () => refreshFamilies(client, [projectKeys.list(subject, ownerId)]),
  })
  const lifecycleAction = project.lifecycle?.closed ? 'reopen' : 'close'
  return (
    <section className="grid max-w-lg gap-4">
      <h2>{m.project_settings()}</h2>
      {linkedRepositories}
      <label className="flex w-fit items-center gap-3">
        <Switch
          aria-label={m.public_project_summary()}
          checked={!!visibility?.visible}
          disabled={publish.isPending}
          onCheckedChange={() => publish.mutate()}
        />
        {m.public_project_summary()}
      </label>
      {publish.isError && (
        <Alert variant="destructive">
          <AlertDescription>{failureText(publish.error)}</AlertDescription>
        </Alert>
      )}
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          const title = new FormData(event.currentTarget).get('title')
          if (typeof title === 'string' && title.trim())
            change.mutate({ action: 'rename', title: title.trim() })
        }}
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={titleId}>{m.project_name()}</FieldLabel>
            <Input
              id={titleId}
              key={project.title}
              name="title"
              required
              maxLength={512}
              defaultValue={project.title}
            />
          </Field>
        </FieldGroup>
        <Button type="submit" disabled={change.isPending}>
          {m.save_name()}
        </Button>
      </form>
      <Button
        variant="outline"
        disabled={change.isPending}
        onClick={() =>
          change.mutate({
            action: lifecycleAction,
            expectedVersion: project.lifecycle?.version ?? 0,
          })
        }
      >
        {lifecycleAction === 'reopen' ? m.reopen_project() : m.close_project()}
      </Button>
      <AlertDialog
        open={confirm}
        onOpenChange={(open, details) => {
          if (change.isPending) {
            details.cancel()
            return
          }
          change.reset()
          setConfirm(open)
        }}
      >
        <AlertDialogTrigger render={<Button variant="destructive" disabled={change.isPending} />}>
          {m.delete_project()}
        </AlertDialogTrigger>
        <AlertDialogContent initialFocus={cancelDelete}>
          <AlertDialogHeader>
            <AlertDialogTitle>{m.delete_project()}</AlertDialogTitle>
            <AlertDialogDescription>
              {m.confirm_project_permanent_delete({ name: project.title })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {change.isError && (
            <Alert variant="destructive">
              <AlertDescription>{failureText(change.error)}</AlertDescription>
            </Alert>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel ref={cancelDelete} disabled={change.isPending}>
              {m.cancel()}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={change.isPending}
              onClick={() => change.mutate({ action: 'delete' })}
            >
              {m.confirm_delete()}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {!confirm && change.isError && (
        <Alert variant="destructive">
          <AlertDescription>{failureText(change.error)}</AlertDescription>
        </Alert>
      )}
    </section>
  )
}
