import type { RepositoryAccessTarget } from '../contracts/repository-public.api.ts'
import type { EditIssueDependencies } from '../ports/outbound/repository-edit-issue.out-port.ts'
import { editIssue } from './repository-edit-issue.command.ts'
import { matchesExpectedSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import type { ManageIssueCommand } from '../ports/inbound/repository-manage-issue.in-port.ts'
import type { ManageIssue } from '../ports/outbound/repository-manage-issue.out-port.ts'

/** 來源工作與留言各自採用其版本及授權；作者資格由留言交易查核。 */
export async function manageIssue(
  command: Exclude<ManageIssueCommand, { action: 'edit' }>,
  access: {
    canManage: boolean
    canModerate: boolean
    canAssignTo: (id: string) => boolean | Promise<boolean>
  },
  store: ManageIssue,
) {
  if (
    command.action === 'create' &&
    (command.sourceBlock ||
      command.issueType ||
      command.issueFields ||
      command.initialLabels ||
      command.initialMilestone ||
      command.workflowStatus) &&
    !access.canModerate
  )
    return { status: 'forbidden' } as const
  if (command.action === 'classify' && !access.canModerate) return { status: 'forbidden' } as const
  if (command.action === 'create' && command.parentIssueId && !access.canManage)
    return { status: 'forbidden' } as const
  if (command.action === 'create' && command.initialAssigneeId) {
    if (!access.canManage) return { status: 'forbidden' } as const
    if (!(await access.canAssignTo(command.initialAssigneeId)))
      return { status: 'invalid' } as const
  }
  if (command.action === 'add-reaction' || command.action === 'remove-reaction') {
    const issue = await store.reactToComment(command.id, command)
    return issue ? ({ status: 'ok', issue } as const) : ({ status: 'conflict' } as const)
  }
  if (command.action === 'moderate-comment' && !access.canModerate)
    return { status: 'forbidden' } as const
  if (
    command.action === 'edit-comment' ||
    command.action === 'delete-comment' ||
    command.action === 'moderate-comment'
  ) {
    const issue = await store.reviseComment(command.id, command)
    return issue ? ({ status: 'ok', issue } as const) : ({ status: 'conflict' } as const)
  }
  if (command.action !== 'create' && command.action !== 'comment' && !access.canManage)
    return { status: 'forbidden' } as const
  if (
    command.action === 'assign' &&
    command.assigneeId !== null &&
    !(await access.canAssignTo(command.assigneeId))
  )
    return { status: 'invalid' } as const
  const issue =
    command.action === 'create'
      ? await store.create(command.requestId, command.title, command.body, command.sourceBlock, {
          ...(command.initialLabels && { initialLabels: command.initialLabels }),
          ...(command.initialMilestone && { initialMilestone: command.initialMilestone }),
          ...(command.workflowStatus && { workflowStatus: command.workflowStatus }),
          ...(command.parentIssueId && { parentIssueId: command.parentIssueId }),
          ...(command.initialAssigneeId && { initialAssigneeId: command.initialAssigneeId }),
          ...(command.issueType && { issueType: command.issueType }),
          ...(command.issueFields && { issueFields: command.issueFields }),
        })
      : command.action === 'comment'
        ? await store.comment(command.id, command.requestId, command.body)
        : await store.change(command.id, command.expectedVersion, command)
  return issue ? ({ status: 'ok', issue } as const) : ({ status: 'conflict' } as const)
}

/**
 * A committed close may trigger a best-effort delivery drain; the durable source event
 * remains authoritative even when that independent drain fails.
 */
async function manageIssueAndNotify(
  command: Exclude<ManageIssueCommand, { action: 'edit' }>,
  access: Parameters<typeof manageIssue>[1],
  store: ManageIssue,
  organizationOwned: boolean,
  notify: () => Promise<unknown>,
  report: (error: unknown) => void,
) {
  const result = await manageIssue(command, access, store)
  if (command.action === 'close' && result.status === 'ok' && organizationOwned) {
    try {
      await notify()
    } catch (error) {
      report(error)
    }
  }
  return result
}

type IssueOperation = ManageIssueCommand<{ issueNumber: number }> & {
  ownerId: string
  repositoryId: string
  expectedSubject?: string
}
type IssueAccess = Omit<RepositoryAccessTarget, 'repositoryId' | 'subject'> & {
  triageRole: boolean
  writeRole: boolean
}

/** Resolve a public number under its repository before the writer rechecks the stable ID.
 * Content edits use the independent revision transaction and never reuse work-state authority. */
export async function operateIssue(
  subject: string,
  command: IssueOperation,
  sources: {
    access: (
      repositoryId: string,
      subject: string,
      ownerId: string,
    ) => Promise<IssueAccess | undefined>
    issueId: (repositoryId: string, number: number) => Promise<string | undefined>
    readableOwner: (repositoryId: string, subject: string) => Promise<string | undefined>
    commands: (access: IssueAccess, expectedNumber?: number) => ManageIssue
    edits: () => EditIssueDependencies
    notify: () => Promise<unknown>
    report: (error: unknown) => void
    now: () => number
  },
) {
  if (!matchesExpectedSubject(subject, command.expectedSubject))
    return { status: 'forbidden' } as const
  const { repositoryId, ownerId } = command
  if (command.action === 'edit')
    return editIssue(
      sources.edits(),
      { subject, ownerId, repositoryId, issueNumber: command.issueNumber },
      command,
      sources.now(),
    )
  const access = await sources.access(repositoryId, subject, ownerId)
  if (!access) return { status: 'not-found' } as const
  let resolved: Exclude<ManageIssueCommand, { action: 'edit' }>
  if (command.action === 'create') resolved = command
  else {
    const id = await sources.issueId(repositoryId, command.issueNumber)
    if (!id) return { status: 'not-found' } as const
    resolved = { ...command, id }
  }
  return manageIssueAndNotify(
    resolved,
    {
      canManage: access.triageRole,
      canModerate: access.writeRole,
      canAssignTo: async (id) => (await sources.readableOwner(repositoryId, id)) !== undefined,
    },
    sources.commands(access, command.action === 'create' ? undefined : command.issueNumber),
    access.ownerId.startsWith('organization:'),
    sources.notify,
    sources.report,
  )
}
