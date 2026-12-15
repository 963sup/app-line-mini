import { IssueWorkspacePage, type IssueLinks } from './issue-workspace-page'

export function IssueDetailPage({
  issueNumber,
  links,
}: {
  issueNumber: number
  links: IssueLinks
}) {
  return <IssueWorkspacePage issueNumber={issueNumber} links={links} />
}
