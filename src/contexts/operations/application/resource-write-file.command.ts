import { prepareFileWrite } from '../contracts/resource-public.api.ts'
import type { FileWrite } from '../contracts/resource-public.api.ts'
import type { WriteFile } from '../ports/outbound/resource-write-file.out-port.ts'

export async function writeFile(command: FileWrite, canManage: boolean, write: WriteFile) {
  if (!canManage) return { status: 'forbidden' } as const
  const prepared = prepareFileWrite(command)
  if (!prepared) return { status: 'invalid' } as const
  const revision = await write(prepared)
  return revision ? ({ status: 'ok', ...revision } as const) : ({ status: 'conflict' } as const)
}

/**
 * Stage an immutable object, then publish its revision through the source transaction.
 * Acknowledged denial/replay permits cleanup of only this attempt's object.
 * A thrown commit has unknown outcome: retain the object, since a committed revision may reference it.
 */
export async function publishFileRevision(
  stage: () => Promise<FileWrite['file']>,
  commit: (file: FileWrite['file']) => Promise<Awaited<ReturnType<typeof writeFile>> | undefined>,
  discard: (path: string) => Promise<unknown>,
) {
  const file = await stage()
  const result = await commit(file)
  if (result?.status !== 'ok' || result.path !== file.path) await discard(file.path)
  return result
}

type PublicationTarget = {
  ownerId: string
  ownerVersion: number | null
  ownerGeneration: number
  canManage: boolean
}
type PublicationIntent =
  | Omit<Extract<FileWrite, { action: 'create' }>, 'file'>
  | Omit<Extract<FileWrite, { action: 'revise' }>, 'file'>

/** Check the current manager before uploading. The writer must recheck this target atomically. */
export async function publishRepositoryFile(
  command: PublicationIntent,
  ports: {
    access: () => Promise<PublicationTarget | undefined>
    stage: Parameters<typeof publishFileRevision>[0]
    writer: (target: PublicationTarget) => WriteFile
    discard: Parameters<typeof publishFileRevision>[2]
  },
) {
  const access = await ports.access()
  if (!access) return { status: 'not-found' } as const
  if (!access.canManage) return { status: 'forbidden' } as const
  const result = await publishFileRevision(
    ports.stage,
    (file) => writeFile({ ...command, file }, access.canManage, ports.writer(access)),
    ports.discard,
  )
  if (!result) return { status: 'conflict' } as const
  if (result.status !== 'ok') return result
  const { fileId, revisionId, version } = result
  return { status: 'ok', fileId, revisionId, version } as const
}
