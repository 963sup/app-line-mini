import { Button } from '@/shadcn/components/ui/button'
import { CreateProjectForm } from './create-project-form'
import { failureText } from '@/app/feedback/failure-text'
import { projectListOptions } from './project-queries'
import { lazy, Suspense, useState, type ReactElement, type ReactNode } from 'react'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  useSidebar,
} from '../../../../shadcn/components/ui/sidebar'

import { useQuery } from '@tanstack/react-query'

const SidebarProjectItems = lazy(() => import('./sidebar-project-items'))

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
  const { data, error, status, refetch } = useQuery(
    projectListOptions(subject, ownerId, detail ? { summaryOnly: true } : undefined),
  )
  const [closed, setClosed] = useState(false)
  const projects =
    data?.projects.filter((project) => Boolean(project.lifecycle?.closed) === closed) ?? []
  const canCreate = !organizationId || (status === 'success' && data?.canCreate === true)
  return (
    <SidebarGroup aria-label="專案">
      <SidebarGroupLabel render={listLink}>專案</SidebarGroupLabel>
      {canCreate && (
        <CreateProjectForm
          subject={subject}
          ownerId={ownerId}
          sidebarOwner={ownerName}
          empty={status === 'success' && !data?.projects.length}
          label="建立專案"
          onCreated={async (number) => {
            setOpenMobile(false)
            await openProject(number)
          }}
        />
      )}
      {(closed || data?.projects.some((project) => project.lifecycle?.closed)) && (
        <Button variant="outline" onClick={() => setClosed(!closed)}>
          {closed ? '顯示開啟的專案' : '顯示已關閉專案'}
        </Button>
      )}
      {status === 'pending' && <p role="status">載入專案中…</p>}
      {status === 'error' && (
        <p role="alert">
          {failureText(error)}{' '}
          <Button variant="outline" onClick={() => void refetch()}>
            重試
          </Button>
        </p>
      )}
      {status === 'success' &&
        (projects.length ? (
          <SidebarMenu>
            {projects.map((project) => (
              <SidebarMenuItem key={project.id} className="px-2 py-1 text-sm">
                {renderProject(project.number, project.title)}
                {(detail || project.repositories.length > 0 || project.items.length > 0) && (
                  <Suspense fallback={null}>
                    <SidebarProjectItems
                      project={project}
                      subject={subject}
                      ownerId={ownerId}
                      canCreate={canCreate}
                      initiallyExpanded={
                        detail
                          ? detail.ownerId === ownerId &&
                            Number(detail.projectNumber) === project.number
                          : undefined
                      }
                    />
                  </Suspense>
                )}
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        ) : (
          <p className="px-2 text-sm text-muted-foreground">尚無專案</p>
        ))}
    </SidebarGroup>
  )
}
