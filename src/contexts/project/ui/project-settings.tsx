import { failureText } from '../../../integrations/http/failure-text'
import { run as setVisibility } from '../adapters/in/set-visibility.functions'
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../shadcn/components/ui/button'
import { Input } from '../../../shadcn/components/ui/input'
import type { Project } from '../domain/project'
import { submitProjectChange } from '../adapters/in/manage-project.functions'
import { projectKeys } from './query-keys'

import { useRepositoryList } from '../../repository/ui'
import { run as changeRepositoryLink } from '../adapters/in/manage-repository-links.functions'

function LinkedRepositories({ project, subject, ownerId }: {
  project: Project; subject: string; ownerId: string
}) {
  const directory = useRepositoryList(subject, ownerId)
  const client = useQueryClient()
  const change = useMutation({
    mutationFn: async (command: { action: 'link' | 'unlink'; repositoryId: string }) => {
      const result = await changeRepositoryLink({ data: { ...command, projectId: project.id, subject } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () => client.invalidateQueries({ queryKey: projectKeys.list(subject, ownerId) }),
  })
  return <section aria-label="連結的儲存庫" className="grid gap-2">
    <h3>連結的儲存庫</h3>
    {directory.isError ? <p role="alert">{failureText(directory.error)}</p>
      : !directory.data ? <p role="status">載入儲存庫…</p>
      : !directory.data.repositories.length ? <p>此擁有者尚無儲存庫。</p>
      : <ul>{directory.data.repositories.map(repo => {
        const linked = project.repositories.some(link => link.id === repo.id)
        return <li key={repo.id} className="flex items-center justify-between gap-2">
          {repo.name}
          <Button type="button" disabled={change.isPending || repo.archived || project.lifecycle?.closed}
            aria-label={(linked ? '解除連結 ' : '連結 ') + repo.name}
            onClick={() => change.mutate({ repositoryId: repo.id, action: linked ? 'unlink' : 'link' })}>
            {linked ? '解除連結' : '連結'}
          </Button>
        </li>
      })}</ul>}
    {change.isError && <p role="alert">{failureText(change.error)}</p>}
  </section>
}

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
      if (command.action === 'delete') onDeleted()
      await client.invalidateQueries({ queryKey: projectKeys.list(subject, ownerId) })
    },
  })
  return (
    <section className="grid max-w-lg gap-4">
      <h2>專案設定</h2>
      <LinkedRepositories project={project} subject={subject} ownerId={ownerId} />
      <button type="button" role="switch" aria-label="公開 Project 摘要" aria-checked={!!visibility?.visible}
        disabled={publish.isPending} onClick={() => publish.mutate()}
        className="group flex w-fit items-center gap-3 disabled:opacity-50">
        <span aria-hidden="true" className="inline-flex h-6 w-11 items-center rounded-full bg-muted-foreground p-0.5 group-aria-checked:bg-primary">
          <span className="size-5 rounded-full bg-background transition-transform group-aria-checked:translate-x-5" />
        </span>公開 Project 摘要
      </button>
      {publish.isError && <p role="alert">{failureText(publish.error)}</p>}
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
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </section>
  )
}
