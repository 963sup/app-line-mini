export type ManageIssueItems = {
  /** 同筆交易驗證專案版本及來源可讀性。null 表示來源不可見，undefined 表示專案已變更。 */
  add: (issueId: string) => Promise<string | null | undefined>
  remove: (itemId: string) => Promise<boolean>
}
