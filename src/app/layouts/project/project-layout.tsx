import { failureText } from '@/app/feedback/failure-text'
import type { ReactNode } from 'react'
import { useMiniAppContext } from '../workspace/workspace-context'
import { useProjectList } from '../../features/project'
import { ProjectPageContext } from './project-context'
import { Button } from '../../../shadcn/components/ui/button'

interface ProjectFrameProps {
  ownerId: string
  number: number
  publicTitle?: string
  backLink: ReactNode
  renderNavigation: (
    views: readonly { id: string; name: string }[] | undefined,
    manage: boolean,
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
      <div className="grid min-w-0 grid-cols-1 gap-5">
        <header className="grid justify-items-start gap-3">
          {backLink}
          <h1>{project.title}</h1>
        </header>
        {renderNavigation(project.views, manage)}
        {children}
      </div>
    </ProjectPageContext.Provider>
  )
}
