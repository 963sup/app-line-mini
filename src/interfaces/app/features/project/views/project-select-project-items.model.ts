import type {
  ProjectItem,
  ProjectViewSummary,
} from '../../../../../contexts/collaboration/contracts/project-client.api.ts'

/** Filters only the already-authorized projection; source order and title tie-breaks are stable across layouts. */
export function selectProjectItems(
  items: ReadonlyArray<ProjectItem>,
  view: Pick<ProjectViewSummary, 'filter' | 'sort'>,
) {
  const term = view.filter.toLocaleLowerCase()
  const visible = items.filter((item) => item.title.toLocaleLowerCase().includes(term))
  return view.sort === 'source'
    ? visible
    : visible.sort(
        (a, b) =>
          a.title.localeCompare(b.title) * (view.sort === 'desc' ? -1 : 1) ||
          a.id.localeCompare(b.id),
      )
}
