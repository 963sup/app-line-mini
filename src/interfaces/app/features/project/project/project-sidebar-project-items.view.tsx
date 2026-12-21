import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { useQuery } from '@tanstack/react-query'
import { useProjectItemChange } from '../project-item/project-change-project-item.model'
import { projectListOptions } from './project-queries.model'
import type { ProjectListEntry } from '../../../../../contexts/collaboration/contracts/project-client.api.ts'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'

type Props = { project: ProjectListEntry; subject: string; ownerId: string; canManage: boolean }

/** Reads detailed project contents on expansion, or observes the active project layout's query. */
export default function ProjectDisclosureContents({
  observeOnly,
  ...props
}: Props & { observeOnly: boolean }) {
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
  const project = query.data.projects.at(0)
  return project ? (
    <ProjectContents {...props} project={project} />
  ) : (
    <p role="status">{m.project_unavailable()}</p>
  )
}

function ProjectContents({ project, subject, ownerId, canManage }: Props) {
  const removal = useProjectItemChange(subject, ownerId)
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
                  {canManage && (
                    <Button
                      type="button"
                      disabled={removal.isPending}
                      onClick={() =>
                        removal.mutate({
                          action: 'remove',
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
