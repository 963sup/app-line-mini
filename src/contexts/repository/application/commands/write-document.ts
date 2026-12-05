import { maxDocumentBytes, type DocumentWrite } from '../../domain/document/document.ts'
import type { WriteDocument } from '../ports/out/write-document.ts'

export async function execute(command: DocumentWrite, canManage: boolean, write: WriteDocument) {
  if (!canManage) return { status: 'forbidden' } as const
  if (!command.file.name || command.file.size < 1 || command.file.size > maxDocumentBytes)
    return { status: 'invalid' } as const
  if (command.action === 'create' && (!command.title.trim() || command.title.trim().length > 512))
    return { status: 'invalid' } as const
  const revision = await write(
    command.action === 'create' ? { ...command, title: command.title.trim() } : command,
  )
  return revision ? ({ status: 'ok', ...revision } as const) : ({ status: 'conflict' } as const)
}
