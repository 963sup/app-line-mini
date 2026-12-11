import { maxFileBytes, type FileWrite } from '../../../domain/file/file.ts'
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
