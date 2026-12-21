import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { Search } from 'lucide-react'
import { ManageDraft } from './project-manage-draft.view'
import { CreateDraftIssue } from './project-create-draft-issue.view'
import { ConvertDraftIssue } from './project-convert-draft-issue.view'
import { ItemArchiveButton } from './project-item-archive-button.view'
import { RemoveProjectIssue } from './project-remove-project-issue.view'
import { ProjectTableView } from '../views/project-table.view'
import type { ProjectScope } from '../project-query-keys.model'
import { Input } from '../../../../shadcn/components/ui/input'
import type {
  IssueProjectItem,
  ProjectItem,
  ProjectListEntry,
} from '../../../../../contexts/collaboration/contracts/project-client.api.ts'

/** Keeps the item detail panel aligned with workspace surfaces while preserving the sticky layout. */
export function ProjectItems({
  project,
  itemId,
  filter,
  onFilter,
  renderItem,
  renderSource,
  archived,
  onCreated,
  onRemoved,
  closeDetail,
  toolbar,
  manageScope,
  renderDeadlines,
}: {
  project: ProjectListEntry
  itemId?: string
  filter: string
  onFilter: (text: string) => void
  renderItem: (item: ProjectItem) => ReactNode
  renderSource: (item: IssueProjectItem) => ReactNode
  archived: boolean
  onCreated: (id: string) => void
  onRemoved?: () => void
  closeDetail: ReactNode
  toolbar?: ReactNode
  manageScope?: ProjectScope
  renderDeadlines?: (item: ProjectItem) => ReactNode
}) {
  const archivedItems = useMemo(() => project.archivedItems ?? [], [project.archivedItems])
  const selectedArchived = archivedItems.find((item) => item.id === itemId)
  const selected = selectedArchived ?? project.items.find((item) => item.id === itemId)
  const items = archived ? archivedItems : project.items
  const archiveButton = selected && manageScope && (
    <ItemArchiveButton
      key={'archive:' + selected.id}
      {...manageScope}
      itemId={selected.id}
      archived={Boolean(selectedArchived)}
    />
  )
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
          footer={
            manageScope &&
            !archived && (
              <CreateDraftIssue key={project.id} {...manageScope} onCreated={onCreated} />
            )
          }
          fields={project.fields}
          fieldScope={manageScope}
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
                {selected.kind === 'draft' && manageScope && (
                  <ManageDraft
                    key={selected.id + ':' + (selected.contentVersion ?? 0)}
                    item={selected}
                    scope={manageScope}
                  />
                )}
                {!selectedArchived && renderDeadlines?.(selected)}
                {selected.kind === 'draft' && manageScope && (
                  <ConvertDraftIssue
                    key={'convert:' + selected.id}
                    {...manageScope}
                    itemId={selected.id}
                  />
                )}
                {manageScope && onRemoved ? (
                  <div key={'archive:' + selected.id} className="grid gap-2">
                    {archiveButton}
                    {selected.kind === 'issue' && (
                      <RemoveProjectIssue
                        {...manageScope}
                        itemId={selected.id}
                        onRemoved={onRemoved}
                      />
                    )}
                  </div>
                ) : (
                  archiveButton
                )}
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
