import type { Issue, IssueChange } from '../../../contracts/index.ts'

export type Port = {
  create(requestId: string, title: string): Promise<Issue | undefined>
  change(id: string, version: number, change: IssueChange): Promise<Issue | undefined>
}
