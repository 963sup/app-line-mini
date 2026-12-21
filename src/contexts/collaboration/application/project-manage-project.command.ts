import { projectTitle } from '../domain/project-planning-project.aggregate.ts'

export type ProjectChange = { id: string; organizationId?: string; subject?: string } & (
  | { action: 'close' | 'reopen'; expectedVersion: number }
  | { action: 'delete' }
  | { action: 'rename'; title: string }
)
type WriteOwner = { id: string; version?: number }

/** Route the authorized, normalized change through its specific versioned write capability. */
export async function manageProjectForActor(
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
  if (command.subject !== undefined && command.subject !== subject)
    return { status: 'forbidden' } as const
  if (command.action === 'rename') {
    const title = projectTitle(command.title)
    if (!title) return { status: 'invalid' } as const
    command = { ...command, title }
  }
  const owner = await resolveOwner(subject, command.organizationId)
  if (!owner) return { status: 'forbidden' } as const
  const written =
    command.action === 'rename'
      ? await store.rename(owner.id, command.id, command.title, owner.version)
      : command.action === 'delete'
        ? await store.remove(owner.id, command.id, owner.version)
        : await store.setClosed(
            owner.id,
            command.id,
            command.action === 'close',
            command.expectedVersion,
            owner.version,
          )
  return written ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
