import type {
  IssueProjectItem,
  ProjectItem,
} from '../../../../../contexts/collaboration/contracts/project-client.api.ts'

type Cell = { items: Array<IssueProjectItem>; completed: number }
type Row = { name: string; cells: Map<string, Cell>; completed: number; total: number }
export type MatrixSectionData = {
  name: string
  columns: Map<string, string>
  rows: Map<string, Row>
}

/** Input is the viewer's filtered, active Project membership (one item per Issue).
 * Storage is proportional to visible items, not the Cartesian product of the axes. */
export function workMatrix(items: ReadonlyArray<ProjectItem>) {
  const sections = new Map<string, MatrixSectionData>()
  const unmapped: Array<ProjectItem> = []
  let total = 0,
    completed = 0
  for (const item of items) {
    if (item.kind !== 'issue' || !item.workPosition) {
      unmapped.push(item)
      continue
    }
    const { labelId, labelName, templateKey } = item.workPosition
    const section: MatrixSectionData = sections.get(item.repositoryId) ?? {
      name: item.repositoryName,
      columns: new Map(),
      rows: new Map(),
    }
    sections.set(item.repositoryId, section)
    if (!section.columns.has(templateKey)) section.columns.set(templateKey, item.title)
    const row: Row = section.rows.get(labelId) ?? {
      name: labelName,
      cells: new Map(),
      completed: 0,
      total: 0,
    }
    section.rows.set(labelId, row)
    const cell: Cell = row.cells.get(templateKey) ?? { items: [], completed: 0 }
    row.cells.set(templateKey, cell)
    cell.items.push(item)
    row.total++
    total++
    if (item.closeReason === 'completed') {
      completed++
      row.completed++
      cell.completed++
    }
  }
  return { sections, unmapped, total, completed }
}
