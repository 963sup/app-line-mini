import type { ReactNode } from 'react'
import { Input } from '../../../../shadcn/components/ui/input'
import type { ProjectListEntry } from '../../../../contexts/project/contracts/client.ts'
import type { ProjectItem } from '../../../../contexts/project/contracts/client.ts'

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
}) {
  const archivedItems = project.archivedItems ?? []
  const selectedArchived = archivedItems.find((item) => item.id === itemId)
  const selected = selectedArchived ?? project.items.find((item) => item.id === itemId)
  const items = (archived ? archivedItems : project.items).filter((item) =>
    item.title.toLocaleLowerCase().includes(filter.toLocaleLowerCase()),
  )
  return (
    <section className="grid gap-4">
      <h2 className="font-semibold">{archived ? '已封存項目' : '所有項目'}</h2>
      <label>
        篩選標題
        <Input value={filter} onChange={(event) => onFilter(event.target.value)} />
      </label>
      {items.length ? (
        <ul>
          {items.map((item) => (
            <li key={item.id}>{renderItem(item)}</li>
          ))}
        </ul>
      ) : (
        <p>{filter ? '沒有符合的項目。' : '尚無可見項目。'}</p>
      )}
      {itemId && (
        <aside aria-label="項目詳情" className="grid gap-2 rounded border p-4">
          {selected ? (
            <>
              <h3>{selected.title}</h3>
              <p>{selected.kind === 'draft' ? '專案草稿' : renderSource(selected)}</p>
              {selected.kind === 'draft' && renderDraftAction?.(selected.id)}
              {renderArchive?.(selected.id, Boolean(selectedArchived))}
            </>
          ) : (
            <p>找不到可存取的項目。</p>
          )}
          {closeDetail}
        </aside>
      )}
    </section>
  )
}
