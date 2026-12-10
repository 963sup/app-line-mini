export interface DraftProjectItem {
  id: string
  kind: 'draft'
  title: string
}

export type ProjectItem =
  | DraftProjectItem
  | {
      id: string
      kind: 'issue'
      issueId: string
      repositoryId: string
      repositoryOwnerId: string
      repositoryName: string
      number: number
      title: string
      closeReason: string | null
    }

export function draftTitle(input: string) {
  const title = input.trim()
  return title && title.length <= 512 ? title : undefined
}
