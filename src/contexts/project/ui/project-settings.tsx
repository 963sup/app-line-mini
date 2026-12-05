import { run as setVisibility } from '../adapters/in/set-visibility.functions'
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../shadcn/components/ui/button'
import { Input } from '../../../shadcn/components/ui/input'
import type { Project } from '../domain/project'
import { submitProjectChange } from '../adapters/in/manage-project.functions'
import { projectKeys } from './query-keys'

export function ProjectSettings({
  project,
  ownerId,
  subject,
  onDeleted,
}: {
  project: Project
  ownerId: string
  subject: string
  onDeleted: () => void
}) {
  const client = useQueryClient()
  const { id, visibility } = project
  const [confirm, setConfirm] = useState(false)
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
      if (result.status !== 'ok') throw new Error(result.status)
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
      if (result.status !== 'ok') throw new Error(result.status)
    },
    onSuccess: async (_, command) => {
      if (command.action === 'delete') onDeleted()
      await client.invalidateQueries({ queryKey: projectKeys.list(subject, ownerId) })
    },
  })
  return (
    <section className="grid max-w-lg gap-4">
      <h2>專案設定</h2>
      <Button type="button" disabled={publish.isPending} onClick={() => publish.mutate()}>
        {visibility?.visible ? '設為私人 Project' : '公開 Project 摘要'}
      </Button>
      {publish.isError && <p role="alert">{publish.error.message}</p>}
      <form
        className="grid gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          const title = new FormData(event.currentTarget).get('title')
          if (typeof title === 'string' && title.trim())
            change.mutate({ action: 'rename', title: title.trim() })
        }}
      >
        <label>
          專案名稱
          <Input
            key={project.title}
            name="title"
            required
            maxLength={512}
            defaultValue={project.title}
          />
        </label>
        <Button type="submit" disabled={change.isPending}>
          儲存名稱
        </Button>
      </form>
      <Button
        variant="outline"
        disabled={change.isPending}
        onClick={() =>
          change.mutate({
            action: project.lifecycle?.closed ? 'reopen' : 'close',
            expectedVersion: project.lifecycle?.version ?? 0,
          })
        }
      >
        {project.lifecycle?.closed ? '重新開啟專案' : '關閉專案'}
      </Button>
      {confirm ? (
        <div>
          <p>永久刪除「{project.title}」及其收錄？來源 Issue 會保留。</p>
          <Button disabled={change.isPending} onClick={() => change.mutate({ action: 'delete' })}>
            確認刪除
          </Button>
          <Button variant="outline" disabled={change.isPending} onClick={() => setConfirm(false)}>
            取消
          </Button>
        </div>
      ) : (
        <Button variant="destructive" disabled={change.isPending} onClick={() => setConfirm(true)}>
          刪除專案
        </Button>
      )}
      {change.isError && <p role="alert">{change.error.message}</p>}
    </section>
  )
}
