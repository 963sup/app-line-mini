import type { ComponentProps } from 'react'
import { ProjectTableView } from './project-table'
import { ProjectBoardView } from './project-board-view'
import { ProjectRoadmapView } from './project-roadmap-view'

/** A saved Project View changes only the layout; the same Items and Field operations feed every entry. */
export function ProjectSavedView(props: ComponentProps<typeof ProjectBoardView>) {
  const Renderer =
    props.view.layout === 'roadmap'
      ? ProjectRoadmapView
      : props.view.layout === 'board'
        ? ProjectBoardView
        : ProjectTableView
  return <Renderer key={props.view.id} {...props} />
}
