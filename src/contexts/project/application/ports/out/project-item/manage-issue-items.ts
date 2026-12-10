export type ManageIssueItems = {
  add(issueId: string): Promise<string | undefined>
  remove(itemId: string): Promise<boolean>
}
