import { projectTitle } from '../../../domain/project/project.ts'

export type ProjectChange = { id: string; organizationId?: string; subject?: string } & (
  | { action: 'close' | 'reopen'; expectedVersion: number }
  | { action: 'delete' }
  | { action: 'rename'; title: string }
)
type WriteOwner = { id: string; version?: number }

export async function manageProject(
  subject: string,
  command: ProjectChange,
  resolveOwner: (subject: string, organizationId?: string) => Promise<WriteOwner | undefined>,
  write: (owner: WriteOwner, command: ProjectChange) => Promise<boolean>,
) {
  if (command.subject !== undefined && command.subject !== subject)
    return { status: 'forbidden' } as const
  if (command.action === 'rename') {
    const title = projectTitle(command.title)
    if (!title) return { status: 'invalid' } as const
    command = { ...command, title }
  }
  const owner = await resolveOwner(subject, command.organizationId)
  if (!owner) return { status: 'forbidden' } as const
  return (await write(owner, command))
    ? ({ status: 'ok' } as const)
    : ({ status: 'conflict' } as const)
}
