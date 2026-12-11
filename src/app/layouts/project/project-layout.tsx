import { failureText } from '@/app/feedback/failure-text'
import { useState, type ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { useMiniAppContext } from '../workspace/workspace-context'
import { useProjectList, ViewForm } from '../../features/project'
import { ProjectPageContext } from './project-context'
import { Button } from '../../../shadcn/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/shadcn/components/ui/popover'

interface ProjectFrameProps {
  ownerId: string
  number: number
  publicTitle?: string
  backLink: ReactNode
  onViewSaved: (id: string) => void
  renderNavigation: (
    views: readonly { id: string; name: string }[] | undefined,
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
  if (query.isPending) return <p role="status">載入專案中…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)} <Button onClick={() => void query.refetch()}>重試</Button>
      </p>
    )
  if (!project && publicTitle) return <h1>{publicTitle}</h1>
  if (!project) return <p role="status">找不到可存取的專案。</p>
  const manage = subject === ownerId || query.data?.canCreate === true
  return (
    <ProjectPageContext.Provider value={{ project, manage, subject }}>
      <div className="grid min-w-0 grid-cols-1 gap-3">
        <header className="flex flex-wrap items-center gap-3 border-b pb-3">
          <div className="text-sm text-muted-foreground">{backLink}</div>
          <h1 className="mb-0! min-w-0 flex-1 break-words text-xl! font-semibold!">
            {project.title}
          </h1>
        </header>
        {renderNavigation(
          project.views,
          manage,
          manage ? (
            <NewView
              key={project.id}
              scope={{ subject, ownerId, projectId: project.id }}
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
  onSaved,
}: {
  scope: { subject: string; ownerId: string; projectId: string }
  onSaved: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button size="sm" variant="ghost" />}>
        <Plus aria-hidden />
        新增視圖
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 max-w-[calc(100vw-2rem)]">
        <ViewForm
          scope={scope}
          onSaved={(id) => {
            setOpen(false)
            onSaved(id)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
