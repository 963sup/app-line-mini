import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'

export const projectLayouts = ['table', 'board', 'roadmap', 'matrix'] as const
export interface ProjectViewSummary {
  id: string
  name: string
  layout: (typeof projectLayouts)[number]
  groupFieldId?: string | null
  roadmap?: {
    startFieldId: string | null
    endFieldId: string | null
    iterationFieldId: string | null
  } | null
  filter: string
  sort: 'source' | 'asc' | 'desc'
  version: number
}

type ViewFields = Pick<ProjectViewSummary, 'name' | 'filter' | 'sort'> &
  Partial<Pick<ProjectViewSummary, 'layout' | 'groupFieldId' | 'roadmap'>>

export type ViewRevision =
  | ({ action: 'create' } & ViewFields)
  | ({ action: 'update'; version: number } & ViewFields)
  | Readonly<{ action: 'delete'; version: number }>

export type StoredView = Omit<ProjectViewSummary, 'id'> & Readonly<{ retired?: boolean }>

/** Board and roadmap references pin fields and block their retirement. */
export function viewUsesField(view: StoredView, id: string) {
  return (
    !view.retired &&
    ((view.layout === 'board' && view.groupFieldId === id) ||
      (view.layout === 'roadmap' &&
        [
          view.roadmap?.startFieldId,
          view.roadmap?.endFieldId,
          view.roadmap?.iterationFieldId,
        ].includes(id)))
  )
}

/** Decide replay and revision semantics. Only references in the resolved layout need storage reads. */
export function planProjectView(current: StoredView | undefined, command: ViewRevision) {
  if (command.action === 'delete') {
    if (
      !current ||
      current.retired ||
      current.version !== command.version ||
      !canAdvanceVersion(current.version)
    )
      return
    return {
      action: 'retire',
      fields: [],
      data: { retired: true, version: current.version + 1 },
    } as const
  }
  const layout = command.layout ?? current?.layout ?? 'table'
  if (!projectLayouts.includes(layout)) return
  const groupFieldId = layout === 'board' ? (command.groupFieldId ?? current?.groupFieldId) : null
  const roadmap =
    layout === 'roadmap'
      ? (command.roadmap ??
        current?.roadmap ?? { startFieldId: null, endFieldId: null, iterationFieldId: null })
      : null
  const fields: Array<{ id: string; kinds: ReadonlyArray<string> }> = []
  if (roadmap) {
    if (roadmap.iterationFieldId && (roadmap.startFieldId || roadmap.endFieldId)) return
    for (const [id, kind] of [
      [roadmap.startFieldId, 'date'],
      [roadmap.endFieldId, 'date'],
      [roadmap.iterationFieldId, 'iteration'],
    ] as const) {
      if (!id) continue
      if (!/^[a-z0-9-]{1,128}$/i.test(id)) return
      fields.push({ id, kinds: [kind] })
    }
  }
  if (layout === 'board') {
    if (!groupFieldId) return
    fields.push({ id: groupFieldId, kinds: ['single-select', 'iteration'] })
  }
  const { name, filter, sort } = command
  const definition = { layout, groupFieldId, roadmap, name, filter, sort }
  if (command.action === 'create') {
    if (current) {
      if (
        current.retired ||
        current.version !== 1 ||
        current.name !== name ||
        current.filter !== filter ||
        current.sort !== sort ||
        current.layout !== layout ||
        (current.groupFieldId ?? null) !== (groupFieldId ?? null) ||
        (current.roadmap?.startFieldId ?? null) !== (roadmap?.startFieldId ?? null) ||
        (current.roadmap?.endFieldId ?? null) !== (roadmap?.endFieldId ?? null) ||
        (current.roadmap?.iterationFieldId ?? null) !== (roadmap?.iterationFieldId ?? null)
      )
        return
      return { action: 'replay', fields } as const
    }
    return { action: 'create', fields, data: { ...definition, version: 1 } } as const
  }
  if (
    !current ||
    current.retired ||
    current.version !== command.version ||
    !canAdvanceVersion(current.version)
  )
    return
  return {
    action: 'update',
    fields,
    data: { ...definition, version: current.version + 1 },
  } as const
}
