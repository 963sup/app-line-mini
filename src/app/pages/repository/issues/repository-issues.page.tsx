import { IssueWorkspacePage } from './repository-issue-workspace.page'
import type { IssueLinks } from './repository-issue-workspace.page'
import type { ComponentProps } from 'react'

export function IssueListPage({
  view,
  heading,
  state,
  q,
  onTerm,
  onState,
  links,
}: {
  view: NonNullable<ComponentProps<typeof IssueWorkspacePage>['list']>['view']
  heading: string
  state?: 'closed'
  q?: string
  onTerm: (term: string) => void
  onState: (closed: boolean) => void
  links: IssueLinks
}) {
  return (
    <IssueWorkspacePage
      links={links}
      list={{
        view,
        heading,
        closed: state === 'closed',
        term: q ?? '',
        onTerm,
        onState,
      }}
    />
  )
}
