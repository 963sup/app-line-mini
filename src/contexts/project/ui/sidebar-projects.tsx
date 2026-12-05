import { Link } from '@tanstack/react-router'
import { changeProjectItem, createProject, projectListOptions } from './project-queries'
import { projectKeys } from './query-keys'
import { useState, type FormEvent } from 'react'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
} from '../../../shadcn/components/ui/sidebar'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

export function SidebarProjects({ subject, ownerId }: { subject: string; ownerId: string }) {
  const client = useQueryClient()
  const listKey = projectKeys.list(subject, ownerId)
  const organizationId = ownerId === subject ? undefined : ownerId
  const { data, error, status, refetch } = useQuery(projectListOptions(subject, ownerId))
  const [closed, setClosed] = useState(false)
  const projects =
    data?.projects.filter((project) => Boolean(project.lifecycle?.closed) === closed) ?? []
  const canCreate = !organizationId || (status === 'success' && data?.canCreate === true)
  const [requestId, setRequestId] = useState('')
  const [title, setTitle] = useState('')
  const [unconfirmed, setUnconfirmed] = useState(false)
  const creation = useMutation({
    mutationFn: async (fields: { title: string; requestId: string }) => {
      const result = await createProject(ownerId, subject, fields).catch(error => {
        setUnconfirmed(true)
        throw error
      })
      setUnconfirmed(false)
      if (result.status !== 'ok') throw new Error(result.status)
    },
    onSuccess: async () => {
      setRequestId('')
      setTitle('')
      await client.invalidateQueries({ queryKey: listKey })
    },
  })
  const removal = useMutation({
    mutationFn: (fields: { projectId: string; itemId: string }) =>
      changeProjectItem({ action: 'remove', ...fields }),
    onSuccess: () => client.invalidateQueries({ queryKey: listKey }),
  })
  const saving = creation.isPending

  function submit(event: FormEvent) {
    event.preventDefault()
    if (saving || !title.trim()) return
    creation.mutate(
      unconfirmed && creation.variables ? creation.variables : { title: title.trim(), requestId },
    )
  }

  return (
    <SidebarGroup aria-label="Projects">
      <SidebarGroupLabel>Projects</SidebarGroupLabel>
      {(closed || data?.projects.some((project) => project.lifecycle?.closed)) && (
        <button onClick={() => setClosed(!closed)}>
          {closed ? '顯示開啟的專案' : '顯示已關閉專案'}
        </button>
      )}
      {status === 'pending' && <p role="status">載入專案中…</p>}
      {status === 'error' && (
        <p role="alert">
          {String(error)} <button onClick={() => void refetch()}>重試</button>
        </p>
      )}
      {status === 'success' &&
        (projects.length ? (
          <SidebarMenu>
            {projects.map((project) => (
              <SidebarMenuItem key={project.id} className="px-2 py-1 text-sm">
                <Link
                  to="/projects/$ownerId/$projectNumber"
                  params={{ ownerId, projectNumber: String(project.number) }}
                >
                  {project.title}
                </Link>
                {project.repositories.length > 0 && (
                  <ul aria-label={project.title + ' 的程式庫'} className="ml-3 border-l pl-3">
                    {project.repositories.map((repo) => (
                      <li key={repo.id}>{repo.name}</li>
                    ))}
                  </ul>
                )}
                {project.items.length > 0 && (
                  <ul aria-label={project.title + ' 的項目'} className="ml-3 border-l pl-3">
                    {project.items.map((item) => (
                      <li key={item.id}>
                        {item.kind === 'draft' ? (
                          item.title
                        ) : (
                          <>
                            {item.repositoryName} #{item.number} {item.title}
                            {canCreate && (
                              <button
                                type="button"
                                disabled={removal.isPending}
                                onClick={() =>
                                  removal.mutate({
                                    projectId: project.id,
                                    itemId: item.id,
                                  })
                                }
                              >
                                從 Project 移除
                              </button>
                            )}
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        ) : (
          <p className="px-2 text-sm text-muted-foreground">尚無專案</p>
        ))}
      {removal.isError && <p role="alert">{removal.error.message}</p>}
      {canCreate && (
        <button
          type="button"
          className="px-2 py-1 text-left text-sm"
          aria-expanded={!!requestId}
          disabled={saving || unconfirmed}
          onClick={() => {
            setRequestId(requestId ? '' : crypto.randomUUID())
            creation.reset()
          }}
        >
          建立 Project
        </button>
      )}
      {canCreate && requestId && (
        <form onSubmit={submit} className="grid gap-2 px-2 py-1">
          <label>
            專案名稱
            <input
              autoFocus
              required
              maxLength={512}
              value={title}
              disabled={saving || unconfirmed}
              onChange={(event) => setTitle(event.target.value)}
              className="w-full rounded border px-2 py-1"
            />
          </label>
          {creation.isError && <p role="alert">{String(creation.error)}{unconfirmed && ' 可重送同一筆請求。'}</p>}
          <button type="submit" disabled={saving || !title.trim()}>
            {saving ? '建立中…' : unconfirmed ? '確認建立結果' : '建立'}
          </button>
        </form>
      )}
    </SidebarGroup>
  )
}
