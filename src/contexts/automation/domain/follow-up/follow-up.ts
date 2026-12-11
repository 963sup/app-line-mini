export type FollowUpCommand = {
  ownerId: string
  id: string
  sourceRepositoryId: string
  sourceIssueId: string
  destinationRepositoryId: string
} & ({ action: 'read' } | { action: 'run'; title: string })

export type FollowUpRun = Omit<Extract<FollowUpCommand, { action: 'run' }>, 'action'> & {
  actor: string
  destinationIssueId: string
}

/** The captured intent identifies a single committed destination effect. */
export function matchesFollowUp(run: FollowUpRun, command: FollowUpCommand, actor: string) {
  return (
    run.actor === actor &&
    run.sourceIssueId === command.sourceIssueId &&
    run.destinationRepositoryId === command.destinationRepositoryId &&
    (command.action === 'read' || run.title === command.title)
  )
}
