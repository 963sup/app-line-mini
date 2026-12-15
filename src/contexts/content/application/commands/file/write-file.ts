import { maxFileBytes } from '../../../domain/file/file.ts'
import type { FileWrite } from '../../../domain/file/file.ts'
import type { WriteFile } from '../../ports/out/file/write-file.ts'

export async function writeFile(command: FileWrite, canManage: boolean, write: WriteFile) {
  if (!canManage) return { status: 'forbidden' } as const
  if (!command.file.name || command.file.size < 1 || command.file.size > maxFileBytes)
    return { status: 'invalid' } as const
  if (command.action === 'create' && (!command.title.trim() || command.title.trim().length > 512))
    return { status: 'invalid' } as const
  const revision = await write(
    command.action === 'create' ? { ...command, title: command.title.trim() } : command,
  )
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
