export type IssueTraceIntent = {
  action: 'link' | 'unlink'
  contractId: string
  itemId: string
  issueNumber: number
}
export type WriteIssueTrace = (intent: IssueTraceIntent) => Promise<boolean>
