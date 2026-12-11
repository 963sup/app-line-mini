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
} from '@/shadcn/components/ui/alert-dialog'
import { Alert, AlertDescription } from '@/shadcn/components/ui/alert'
import { Field, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field'
import { Switch } from '@/shadcn/components/ui/switch'
import { failureText } from '@/app/feedback/failure-text'
import { run as setVisibility } from '../../../../routes/functions/project/project/set-visibility.functions'
import { useId, useRef, useState, type ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import type { ProjectListEntry } from '../../../../contexts/project/contracts/client.ts'
import { submitProjectChange } from '../../../../routes/functions/project/project/manage-project.functions'
import { projectKeys } from '../query-keys'

export type ProjectSettingsAction = 'rename' | 'close' | 'reopen' | 'delete' | 'setVisibility'

export function ProjectSettings({
  project,
  ownerId,
  subject,
  onDeleted,
  linkedRepositories,
  operation,
}: {
  project: ProjectListEntry
  ownerId: string
  subject: string
  onDeleted: () => void
  linkedRepositories?: ReactNode
  operation?: ProjectSettingsAction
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
    onSettled: () => client.invalidateQueries({ queryKey: projectKeys.list(subject, ownerId) }),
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
    onSuccess: async (_, command) => {
      if (command.action === 'delete') {
        setConfirm(false)
        onDeleted()
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey: projectKeys.list(subject, ownerId) }),
  })
  const lifecycleAction = project.lifecycle?.closed ? 'reopen' : 'close'
  return (
    <section className="grid max-w-lg gap-4">
      {!operation && <h2>專案設定</h2>}
      {linkedRepositories}
      {(!operation || operation === 'setVisibility') && (
        <label className="flex w-fit items-center gap-3">
          <Switch
            aria-label="公開 Project 摘要"
            checked={!!visibility?.visible}
            disabled={publish.isPending}
            onCheckedChange={() => publish.mutate()}
          />
          公開 Project 摘要
        </label>
      )}
      {publish.isError && (
        <Alert variant="destructive">
          <AlertDescription>{failureText(publish.error)}</AlertDescription>
        </Alert>
      )}
      {(!operation || operation === 'rename') && (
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
              <FieldLabel htmlFor={titleId}>專案名稱</FieldLabel>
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
            儲存名稱
          </Button>
        </form>
      )}
      {(!operation || operation === 'close' || operation === 'reopen') && (
        <Button
          variant="outline"
          disabled={change.isPending || (!!operation && operation !== lifecycleAction)}
          onClick={() =>
            change.mutate({
              action: lifecycleAction,
              expectedVersion: project.lifecycle?.version ?? 0,
            })
          }
        >
          {(operation ?? lifecycleAction) === 'reopen' ? '重新開啟專案' : '關閉專案'}
        </Button>
      )}
      {(!operation || operation === 'delete') && (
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
            刪除專案
          </AlertDialogTrigger>
          <AlertDialogContent initialFocus={cancelDelete}>
            <AlertDialogHeader>
              <AlertDialogTitle>刪除專案</AlertDialogTitle>
              <AlertDialogDescription>
                永久刪除「{project.title}」及其收錄？來源 Issue 會保留。
              </AlertDialogDescription>
            </AlertDialogHeader>
            {change.isError && (
              <Alert variant="destructive">
                <AlertDescription>{failureText(change.error)}</AlertDescription>
              </Alert>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel ref={cancelDelete} disabled={change.isPending}>
                取消
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={change.isPending}
                onClick={() => change.mutate({ action: 'delete' })}
              >
                確認刪除
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      {!confirm && change.isError && (
        <Alert variant="destructive">
          <AlertDescription>{failureText(change.error)}</AlertDescription>
        </Alert>
      )}
      {operation && (change.isSuccess || publish.isSuccess) && <p role="status">專案操作完成</p>}
    </section>
  )
}
