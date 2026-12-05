export type Port = {
  add(issueId: string): Promise<string | undefined>
  remove(itemId: string): Promise<boolean>
}
