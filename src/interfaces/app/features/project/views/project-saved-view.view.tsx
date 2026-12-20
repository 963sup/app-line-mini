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
  if (props.view.layout === 'matrix') return <ProjectMatrixView key={props.view.id} {...props} />
  const Renderer =
    props.view.layout === 'roadmap'
      ? ProjectRoadmapView
      : props.view.layout === 'board'
        ? ProjectBoardView
        : ProjectTableView
  return <Renderer key={props.view.id} {...props} />
}
