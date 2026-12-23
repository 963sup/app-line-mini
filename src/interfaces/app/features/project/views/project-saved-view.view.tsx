import { useState } from 'react'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ComponentProps } from 'react'
import type { GraphScope } from './project-work-explorer.view'
import { ProjectMatrixView } from './project-matrix-view.view'
import { ProjectTableView } from './project-table.view'
import { ProjectBoardView } from './project-board-view.view'
import { ProjectRoadmapView } from './project-roadmap-view.view'

/** A saved Project View changes only the layout; the same Items and Field operations feed every entry. */
export function ProjectSavedView(
  props: ComponentProps<typeof ProjectBoardView> & { graphScope: GraphScope },
) {
  const [term, setTerm] = useState('')
  const items = term.trim()
    ? props.items.filter((item) =>
        item.title.toLocaleLowerCase().includes(term.trim().toLocaleLowerCase()),
      )
    : props.items
  const Renderer =
    props.view.layout === 'roadmap'
      ? ProjectRoadmapView
      : props.view.layout === 'board'
        ? ProjectBoardView
        : ProjectTableView
  return (
    <div className="grid min-w-0 gap-3">
      <Input
        type="search"
        placeholder={m.repo_view_filter()}
        aria-label={m.repo_view_filter()}
        value={term}
        onChange={(e) => setTerm(e.target.value)}
      />
      {props.view.layout === 'matrix' ? (
        <ProjectMatrixView key={props.view.id} {...props} items={items} />
      ) : (
        <Renderer key={props.view.id} {...props} items={items} />
      )}
    </div>
  )
}
