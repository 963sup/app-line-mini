import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { CreateProjectForm } from './project-create-project-form.view'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useProjectList } from './project-queries.model'
import { Suspense, lazy, useState } from 'react'
import type { ComponentProps, ReactElement, ReactNode } from 'react'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  useSidebar,
} from '../../../../shadcn/components/ui/sidebar'

const ProjectDisclosureContents = lazy(() => import('./project-sidebar-project-items.view'))

export function SidebarProjects({
  subject,
  ownerId,
  ownerName,
  detail,
  listLink,
  renderProject,
  openProject,
}: {
  subject: string
  ownerId: string
  ownerName: string
  detail?: { ownerId: string; projectNumber: string }
  listLink: ReactElement
  renderProject: (number: number, title: string) => ReactNode
  openProject: (number: number) => Promise<void>
}) {
  const { setOpenMobile } = useSidebar()
  const organizationId = ownerId === subject ? undefined : ownerId
  const { data, error, status, refetch } = useProjectList(subject, ownerId, { summaryOnly: true })
  const [closed, setClosed] = useState(false)
  const projects =
    data?.projects.filter((project) => Boolean(project.lifecycle?.closed) === closed) ?? []
  const canCreate = !organizationId || (status === 'success' && data.canCreate === true)
  return (
    <SidebarGroup role="group" aria-label={m.project()}>
      <SidebarGroupLabel render={listLink}>{m.project()}</SidebarGroupLabel>
      {canCreate && (
        <CreateProjectForm
          subject={subject}
          ownerId={ownerId}
          sidebarOwner={ownerName}
          empty={status === 'success' && !data.projects.length}
          label={m.create_project()}
          onCreated={async (number) => {
            setOpenMobile(false)
            await openProject(number)
          }}
        />
      )}
      {(closed || data?.projects.some((project) => project.lifecycle?.closed)) && (
        <Button variant="outline" onClick={() => setClosed(!closed)}>
          {closed ? m.show_open_projects() : m.show_closed_projects()}
        </Button>
      )}
      {status === 'pending' && <p role="status">{m.loading_projects()}</p>}
      {status === 'error' && (
        <p role="alert">
          {failureText(error)}{' '}
          <Button size="sm" variant="outline" onClick={() => void refetch()}>
            {m.retry()}
          </Button>
        </p>
      )}
      {status === 'success' &&
        (projects.length ? (
          <SidebarMenu>
            {projects.map((project) => {
              const initiallyExpanded =
                detail?.ownerId === ownerId && Number(detail.projectNumber) === project.number
              return (
                <SidebarMenuItem key={project.id} className="px-2 py-1 text-sm">
                  {renderProject(project.number, project.title)}
                  <ProjectDisclosure
                    key={String(initiallyExpanded)}
                    project={project}
                    subject={subject}
                    ownerId={ownerId}
                    canCreate={canCreate}
                    initiallyExpanded={initiallyExpanded}
                  />
                </SidebarMenuItem>
              )
            })}
          </SidebarMenu>
        ) : (
          <p className="px-2 text-sm text-muted-foreground">{m.no_projects()}</p>
        ))}
    </SidebarGroup>
  )
}

// The summary is part of navigation; the detailed operation starts only on expansion.
function ProjectDisclosure({
  initiallyExpanded,
  ...props
}: Omit<ComponentProps<typeof ProjectDisclosureContents>, 'observeOnly'> & {
  initiallyExpanded: boolean
}) {
  const [expanded, setExpanded] = useState(initiallyExpanded)
  return (
    <details open={expanded} onToggle={(event) => setExpanded(event.currentTarget.open)}>
      <summary>{m.project_contents({ name: props.project.title })}</summary>
      {expanded && (
        <Suspense fallback={<p role="status">{m.loading_project_content()}</p>}>
          <ProjectDisclosureContents {...props} observeOnly={initiallyExpanded} />
        </Suspense>
      )}
    </details>
  )
}
