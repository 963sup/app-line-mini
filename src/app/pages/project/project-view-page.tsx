import { ProjectTableView, ViewForm } from '../../features/project'
import { Button } from '@/shadcn/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/shadcn/components/ui/popover'
import { SlidersHorizontal } from 'lucide-react'
import { useProjectPageContext } from '../../layouts/project/project-context'

export function ProjectViewPage({
  ownerId,
  viewId,
  renderItem,
  onDeleted,
}: {
  ownerId: string
  viewId: string
  renderItem: import('react').ComponentProps<typeof ProjectTableView>['renderItem']
  onDeleted: () => void
}) {
  const { project, manage, subject } = useProjectPageContext()
  const view = project.views?.find((v) => v.id === viewId)
  if (view)
    return (
      <>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1 truncate rounded-lg border px-3 py-2 text-sm">
            {view.filter ? '標題篩選：' + view.filter : '未設定標題篩選'}
          </div>
          {manage && (
            <Popover>
              <PopoverTrigger render={<Button variant="outline" />}>
                <SlidersHorizontal aria-hidden />
                視圖設定
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 max-w-[calc(100vw-2rem)]">
                <ViewForm
                  key={view.id + ':' + view.version}
                  scope={{ subject, ownerId, projectId: project.id }}
                  current={view}
                  onDeleted={onDeleted}
                />
              </PopoverContent>
            </Popover>
          )}
        </div>
        <ProjectTableView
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
      <h2>專案視圖</h2>
      <p>找不到可存取的已儲存視圖。</p>
    </section>
  )
}
