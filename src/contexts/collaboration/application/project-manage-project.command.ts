import { projectTitle } from '../domain/project-planning-project.aggregate.ts'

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

/** Route the authorized, normalized change through its specific versioned write capability. */
export function manageProjectForActor(
  subject: string,
  command: ProjectChange,
  resolveOwner: (subject: string, organizationId?: string) => Promise<WriteOwner | undefined>,
  store: {
    rename: (ownerId: string, id: string, title: string, version?: number) => Promise<boolean>
    remove: (ownerId: string, id: string, version?: number) => Promise<boolean>
    setClosed: (
      ownerId: string,
      id: string,
      closed: boolean,
      expectedVersion: number,
      version?: number,
    ) => Promise<boolean>
  },
) {
  return manageProject(subject, command, resolveOwner, (owner, change) => {
    if (change.action === 'rename')
      return store.rename(owner.id, change.id, change.title, owner.version)
    if (change.action === 'delete') return store.remove(owner.id, change.id, owner.version)
    return store.setClosed(
      owner.id,
      change.id,
      change.action === 'close',
      change.expectedVersion,
      owner.version,
    )
  })
}
