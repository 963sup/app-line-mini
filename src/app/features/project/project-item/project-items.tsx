import * as m from '@/app/i18n/generated/messages.js'
import { useMemo, type ReactNode } from 'react'
import { Search } from 'lucide-react'
import { ManageDraft } from './manage-draft'
import { ProjectTableView } from '../views/project-table'
import type { FieldScope } from '../views/project-field-controls'
import { Input } from '../../../../shadcn/components/ui/input'
import type { ProjectListEntry } from '../../../../contexts/project/contracts/client.ts'
import type { ProjectItem } from '../../../../contexts/project/contracts/client.ts'

/** Keeps the item detail panel aligned with workspace surfaces while preserving the sticky layout. */
export function ProjectItems({
  project,
  itemId,
  filter,
  onFilter,
  renderItem,
  renderSource,
  renderDraftAction,
  archived,
  renderArchive,
  closeDetail,
  toolbar,
  addItem,
  fieldScope,
  renderDeadlines,
}: {
  project: ProjectListEntry
  itemId?: string
  filter: string
  onFilter: (text: string) => void
  renderItem: (item: ProjectItem) => ReactNode
  renderSource: (item: Extract<ProjectItem, { kind: 'issue' }>) => ReactNode
  archived: boolean
  renderArchive?: (id: string, archived: boolean) => ReactNode
  renderDraftAction?: (id: string) => ReactNode
  closeDetail: ReactNode
  toolbar?: ReactNode
  addItem?: ReactNode
  fieldScope?: FieldScope
  renderDeadlines?: (item: ProjectItem) => ReactNode
}) {
  const archivedItems = useMemo(() => project.archivedItems ?? [], [project.archivedItems])
  const selectedArchived = archivedItems.find((item) => item.id === itemId)
  const selected = selectedArchived ?? project.items.find((item) => item.id === itemId)
  const items = archived ? archivedItems : project.items
  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-40 flex-1">
          <Search className="absolute top-2 left-2 size-4 text-muted-foreground" aria-hidden />
          <Input
            aria-label={m.filter_title()}
            placeholder={m.filter_items_by_keyword()}
            className="pl-8"
            value={filter}
            onChange={(event) => onFilter(event.target.value)}
          />
        </div>
        {toolbar}
      </div>
      <div
        className={
          itemId
            ? 'grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,22rem)]'
            : 'min-w-0'
        }
      >
        <ProjectTableView
          items={items}
          view={{ name: archived ? '已封存項目' : '所有項目', filter, sort: 'source' }}
          renderItem={renderItem}
          footer={addItem}
          fields={project.fields}
          fieldScope={fieldScope}
          emptyText={filter ? '沒有符合的項目。' : '尚無可見項目。'}
        />
        {itemId && (
          <aside
            aria-label={m.item_details()}
            className="grid gap-3 ui-panel-spacious lg:sticky lg:top-16"
          >
            <div className="flex justify-end border-b pb-2 text-sm">{closeDetail}</div>
            {selected ? (
              <>
                <h3>{selected.title}</h3>
                <p>{selected.kind === 'draft' ? m.project_draft() : renderSource(selected)}</p>
                {selected.kind === 'draft' && selected.body && (
                  <p className="whitespace-pre-wrap break-words">{selected.body}</p>
                )}
                {selected.kind === 'draft' && fieldScope && (
                  <ManageDraft
                    key={selected.id + ':' + (selected.contentVersion ?? 0)}
                    item={selected}
                    scope={fieldScope}
                  />
                )}
                {!selectedArchived && renderDeadlines?.(selected)}
                {selected.kind === 'draft' && renderDraftAction?.(selected.id)}
                {renderArchive?.(selected.id, Boolean(selectedArchived))}
              </>
            ) : (
              <p>{m.item_unavailable()}</p>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}
