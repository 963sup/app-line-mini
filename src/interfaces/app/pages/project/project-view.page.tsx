import type { ComponentProps } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { ProjectSavedView, ViewForm } from '../../features/project/project-public.entry'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/interfaces/shadcn/components/ui/popover'
import { SlidersHorizontal } from 'lucide-react'
import { useProjectPageContext } from '../../layouts/project/project-context.model'

export function ProjectViewPage({
  ownerId,
  viewId,
  renderItem,
  onDeleted,
}: {
  ownerId: string
  viewId: string
  renderItem: ComponentProps<typeof ProjectSavedView>['renderItem']
  onDeleted: () => void
}) {
  const { project, manage, subject } = useProjectPageContext()
  const view = project.views?.find((v) => v.id === viewId)
  if (view)
    return (
      <>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1 truncate rounded-lg border px-3 py-2 text-sm">
            {view.filter ? m.title_filter_value({ value: view.filter }) : m.title_filter_not_set()}
          </div>
          {manage && (
            <Popover>
              <PopoverTrigger render={<Button variant="outline" />}>
                <SlidersHorizontal aria-hidden />
                {m.view_settings()}
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 max-w-[calc(100vw-2rem)]">
                <ViewForm
                  key={view.id + ':' + view.version}
                  scope={{ subject, ownerId, projectId: project.id }}
                  current={view}
                  fields={project.fields}
                  onDeleted={onDeleted}
                />
              </PopoverContent>
            </Popover>
          )}
        </div>
        <ProjectSavedView
          graphScope={{ subject, ownerId, projectNumber: project.number }}
          items={project.items}
          view={view}
          renderItem={renderItem}
          fields={project.fields}
          fieldScope={manage ? { subject, ownerId, projectId: project.id } : undefined}
        />
      </>
    )
  return (
    <section>
      <h2>{m.project_view()}</h2>
      <p>{m.saved_view_unavailable()}</p>
    </section>
  )
}
