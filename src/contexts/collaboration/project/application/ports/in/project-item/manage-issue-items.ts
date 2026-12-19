/** Add by source Issue ID. Removal addresses only the Project Item. */
export type ManageIssueItemsCommand =
  | { action: 'add'; issueId: string }
  | { action: 'remove'; itemId: string }
