import { IssueWorkspacePage } from './repository-issue-workspace.page'
import type { IssueLinks } from './repository-issue-workspace.page'

export function IssueDetailPage({
  issueNumber,
  links,
}: {
  issueNumber: number
  links: IssueLinks
}) {
  return <IssueWorkspacePage issueNumber={issueNumber} links={links} />
}
