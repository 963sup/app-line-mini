import type { Issue } from '../../../../contracts/index.ts'
import type { IssueChange } from '../../../../domain/issue/issue.ts'

export type ManageIssue = {
  comment(id: string, requestId: string, body: string): Promise<Issue | undefined>
  create(requestId: string, title: string, body?: string): Promise<Issue | undefined>
  change(id: string, version: number, change: IssueChange): Promise<Issue | undefined>
}
