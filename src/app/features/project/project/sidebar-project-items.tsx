import * as m from '@/app/i18n/generated/messages.js'
import { Button } from '@/shadcn/components/ui/button'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { changeProjectItem, projectListOptions } from './project-queries'
import { projectKeys } from '../query-keys'
import type { ProjectListEntry } from '../../../../contexts/project/contracts/client.ts'
import { failureText } from '@/app/feedback/failure-text'

type Props = { project: ProjectListEntry; subject: string; ownerId: string; canCreate: boolean }

export default function SidebarProjectItems({
  initiallyExpanded,
  ...props
}: Props & { initiallyExpanded: boolean }) {
  return (
    <ProjectDisclosure
      key={String(initiallyExpanded)}
      {...props}
      initiallyExpanded={initiallyExpanded}
    />
  )
}

function ProjectDisclosure({
  initiallyExpanded,
  ...props
}: Props & { initiallyExpanded: boolean }) {
  const [expanded, setExpanded] = useState(initiallyExpanded)
  return (
    <details open={expanded} onToggle={(event) => setExpanded(event.currentTarget.open)}>
      <summary>{m.project_contents({ name: props.project.title })}</summary>
      {expanded && <ProjectDisclosureContents {...props} observeOnly={initiallyExpanded} />}
    </details>
  )
}

function ProjectDisclosureContents({ observeOnly, ...props }: Props & { observeOnly: boolean }) {
  const query = useQuery({
    ...projectListOptions(props.subject, props.ownerId, { projectNumber: props.project.number }),
    // The active project layout already fetches this exact key.
    enabled: !observeOnly,
  })
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        {!observeOnly && (
          <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
            {m.retry()}
          </Button>
        )}
      </p>
    )
  if (query.isPending) return <p role="status">{m.loading_project_content()}</p>
  const project = query.data?.projects[0]
  return project ? (
    <ProjectContents {...props} project={project} />
  ) : (
    <p role="status">{m.project_unavailable()}</p>
  )
}

function ProjectContents({ project, subject, ownerId, canCreate }: Props) {
  const client = useQueryClient()
  const listKey = projectKeys.list(subject, ownerId)
  const removal = useMutation({
    mutationFn: (fields: { projectId: string; itemId: string }) =>
      changeProjectItem({ action: 'remove', ...fields }),
    onSuccess: () => client.invalidateQueries({ queryKey: listKey }),
  })
  return (
    <>
      {project.repositories.length > 0 && (
        <ul
          aria-label={m.project_repositories_named({ name: project.title })}
          className="ml-3 border-l pl-3"
        >
          {project.repositories.map((repo) => (
            <li key={repo.id}>{repo.name}</li>
          ))}
        </ul>
      )}
      {project.items.length > 0 && (
        <ul
          aria-label={m.project_items_named({ name: project.title })}
          className="ml-3 border-l pl-3"
        >
          {project.items.map((item) => (
            <li key={item.id}>
              {item.kind === 'draft' ? (
                item.title
              ) : (
                <>
                  {item.repositoryName} #{item.number} {item.title}
                  {canCreate && (
                    <Button
                      type="button"
                      disabled={removal.isPending}
                      onClick={() =>
                        removal.mutate({
                          projectId: project.id,
                          itemId: item.id,
                        })
                      }
                    >
                      {m.remove_from_project()}
                    </Button>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {removal.isError && <p role="alert">{failureText(removal.error)}</p>}
    </>
  )
}
