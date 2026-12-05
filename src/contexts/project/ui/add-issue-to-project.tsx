import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { projectKeys } from './query-keys'
import { changeProjectItem, projectListOptions } from './project-queries'

export function AddIssueToProject({
  issueId,
  subject,
  ownerId,
  owners,
}: {
  issueId: string
  subject: string
  ownerId: string
  owners: readonly { id: string; name: string }[]
}) {
  const [open, setOpen] = useState(false)
  const [owner, setOwner] = useState(ownerId)
  const [projectId, setProjectId] = useState('')
  const client = useQueryClient()
  const projects = useQuery({ ...projectListOptions(subject, owner), enabled: open })
  const add = useMutation({
    mutationFn: () => changeProjectItem({ action: 'add', projectId, issueId }),
    onSuccess: () => client.invalidateQueries({ queryKey: projectKeys.ownerScope(subject) }),
  })
  const choices =
    owner === subject || projects.data?.canCreate ? (projects.data?.projects ?? []) : []
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)}>
        加入 Project
      </button>
    )
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (projectId && !add.isPending) add.mutate()
      }}
    >
      <label>
        Project 所有者
        <select
          value={owner}
          disabled={add.isPending}
          onChange={(event) => {
            setOwner(event.target.value)
            setProjectId('')
            add.reset()
          }}
        >
          {(owners.length ? owners : [{ id: ownerId, name: '目前工作區' }]).map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Project
        <select
          value={projectId}
          disabled={add.isPending}
          onChange={(event) => {
            setProjectId(event.target.value)
            add.reset()
          }}
        >
          <option value="">選擇 Project</option>
          {choices.map((project) => (
            <option key={project.id} value={project.id}>
              {project.title}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" disabled={!projectId || add.isPending}>
        確認收錄
      </button>
      {add.isSuccess && <p role="status">已加入 Project</p>}
      {(projects.isError || add.isError) && <p role="alert">{String(projects.error ?? add.error)}</p>}
    </form>
  )
}
