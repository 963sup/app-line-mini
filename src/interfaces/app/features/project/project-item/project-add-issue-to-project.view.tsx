import { refreshFamilies } from '../../../query/query-refresh.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { projectKeys } from '../project-query-keys.model'
import { changeProjectItem } from './project-change-project-item.model'
import { projectListOptions } from '../project/project-queries.model'

export function AddIssueToProject({
  issueId,
  subject,
  ownerId,
  owners,
}: {
  issueId: string
  subject: string
  ownerId: string
  owners: ReadonlyArray<{ id: string; name: string }>
}) {
  const [open, setOpen] = useState(false)
  const [owner, setOwner] = useState(ownerId)
  const [projectId, setProjectId] = useState('')
  const client = useQueryClient()
  const projects = useQuery({
    ...projectListOptions(subject, owner, { summaryOnly: true }),
    enabled: open,
  })
  const add = useMutation({
    mutationFn: () => changeProjectItem({ action: 'add', projectId, issueId }),
    onSuccess: () => refreshFamilies(client, [projectKeys.ownerScope(subject)]),
  })
  const choices =
    owner === subject || projects.data?.canCreate ? (projects.data?.projects ?? []) : []
  if (!open)
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        {m.add_to_project()}
      </Button>
    )
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (projectId && !add.isPending) add.mutate()
      }}
    >
      <label>
        {m.project_owner()}
        <NativeSelect
          value={owner}
          disabled={add.isPending}
          onChange={(event) => {
            setOwner(event.target.value)
            setProjectId('')
            add.reset()
          }}
        >
          {(owners.length ? owners : [{ id: ownerId, name: '目前工作區' }]).map((account) => (
            <NativeSelectOption key={account.id} value={account.id}>
              {account.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      <label>
        {m.project()}
        <NativeSelect
          value={projectId}
          disabled={add.isPending}
          onChange={(event) => {
            setProjectId(event.target.value)
            add.reset()
          }}
        >
          <NativeSelectOption value="">{m.select_project_en()}</NativeSelectOption>
          {choices.map((project) => (
            <NativeSelectOption key={project.id} value={project.id}>
              {project.title}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      <Button type="submit" disabled={!projectId || add.isPending}>
        {m.confirm_collection()}
      </Button>
      {add.isSuccess && <p role="status">{m.added_to_project()}</p>}
      {(projects.isError || add.isError) && (
        <p role="alert">{String(projects.error ?? add.error)}</p>
      )}
    </form>
  )
}
