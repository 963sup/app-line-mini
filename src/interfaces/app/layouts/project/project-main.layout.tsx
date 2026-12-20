import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { useMiniAppContext } from '../mini-app/mini-app-context.model'
import { ViewForm, useProjectList } from '../../features/project/project-public.entry'
import { ProjectPageContext } from './project-context.model'
import { Button } from '../../../shadcn/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/interfaces/shadcn/components/ui/popover'

interface ProjectFrameProps {
  ownerId: string
  number: number
  publicTitle?: string
  backLink: ReactNode
  onViewSaved: (id: string) => void
  renderNavigation: (
    views: ReadonlyArray<{ id: string; name: string }> | undefined,
    manage: boolean,
    newView: ReactNode,
  ) => ReactNode
  children: ReactNode
}

export function ProjectLayout(props: ProjectFrameProps) {
  const session = useMiniAppContext()
  if (!session) return props.publicTitle ? <h1>{props.publicTitle}</h1> : null
  return <ProjectShell {...props} subject={session.account.id} />
}

function ProjectShell({
  subject,
  ownerId,
  number,
  publicTitle,
  backLink,
  onViewSaved,
  renderNavigation,
  children,
}: ProjectFrameProps & { subject: string }) {
  const query = useProjectList(subject, ownerId, { projectNumber: number })
  const project = query.data?.projects[0]
  if (query.isPending) return <p role="status">{m.loading_projects()}</p>
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
  if (!project && publicTitle) return <h1>{publicTitle}</h1>
  if (!project) return <p role="status">{m.project_unavailable()}</p>
  const manage = subject === ownerId || query.data.canCreate === true
  return (
    <ProjectPageContext.Provider value={{ project, manage, subject }}>
      <div className="grid min-w-0 grid-cols-1 gap-3">
        <header className="flex flex-wrap items-center gap-3 border-b pb-3">
          <h1 className="min-w-0 flex-1">{project.title}</h1>
          <div className="text-sm text-muted-foreground">{backLink}</div>
        </header>
        {renderNavigation(
          project.views,
          manage,
          manage ? (
            <NewView
              key={project.id}
              scope={{ subject, ownerId, projectId: project.id }}
              fields={project.fields}
              onSaved={onViewSaved}
            />
          ) : null,
        )}
        {children}
      </div>
    </ProjectPageContext.Provider>
  )
}

function NewView({
  scope,
  fields,
  onSaved,
}: Pick<ComponentProps<typeof ViewForm>, 'scope' | 'fields'> & {
  onSaved: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button size="sm" variant="ghost" />}>
        <Plus aria-hidden />
        {m.add_view()}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 max-w-[calc(100vw-2rem)]">
        <ViewForm
          scope={scope}
          fields={fields}
          onSaved={(id) => {
            setOpen(false)
            onSaved(id)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
