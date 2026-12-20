import type { ProjectListSelection } from '../../../../contexts/collaboration/contracts/project-client.api.ts'

/** Project commands use the stable ID. Directory routes select by owner-local number. */
export type ProjectScope = { subject: string; ownerId: string; projectId: string }

const ownerScope = (subject: string) => ['project.list-my-projects', subject] as const

export const projectKeys = {
  ownerScope,
  list(subject: string, ownerId: string, selection?: ProjectListSelection) {
    const scope = [...ownerScope(subject), ownerId] as const
    if (selection?.projectNumber !== undefined)
      return [
        ...scope,
        {
          projectNumber: selection.projectNumber,
          ...(selection.graph && { graph: true as const }),
        },
      ] as const
    return selection?.summaryOnly ? ([...scope, { summaryOnly: true }] as const) : scope
  },
}

export const projectTaskListKey = (subject: string) => ['project.task.list', subject] as const
