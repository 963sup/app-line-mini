import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'

type StoredFile = { path: string; name: string; size: number; sha256: string }
export const maxFileBytes = 4 * 1024 * 1024

export type FileRevision = Readonly<{
  id: string
  fileId: string
  version: number
  title: string
  file?: StoredFile
  content?: string
}>

export type FileSummary = Omit<FileRevision, 'content' | 'file'>

export type FileWrite = Readonly<{ requestId: string; file: StoredFile }> &
  (
    | { action: 'create'; title: string }
    | { action: 'revise'; fileId: string; expectedVersion: number }
  )

/** Normalize a candidate write only; source authorization and publication stay with Information. */
export function prepareFileWrite(command: FileWrite): FileWrite | undefined {
  if (!command.file.name || command.file.size < 1 || command.file.size > maxFileBytes) return
  if (command.action === 'create') {
    const title = command.title.trim()
    if (!title || title.length > 512) return
    return { ...command, title }
  }
  return command
}

/** Create starts at one; a real revision must have a representable successor. */
export function fileRevisionVersion(command: FileWrite) {
  if (command.action === 'create') return 1
  return command.expectedVersion >= 1 && canAdvanceVersion(command.expectedVersion)
    ? command.expectedVersion + 1
    : undefined
}

/** Match the immutable receipt in the authorized repository, even if the request names another file. */
export function replayedFilePath(
  previous: Pick<FileRevision, 'fileId' | 'version' | 'file' | 'title'>,
  command: FileWrite,
  version: number,
) {
  return previous.version === version &&
    previous.file?.sha256 === command.file.sha256 &&
    previous.file.name === command.file.name &&
    (command.action === 'create'
      ? previous.title === command.title
      : previous.fileId === command.fileId)
    ? previous.file.path
    : undefined
}

/** A new file must not exist; revising preserves its title and matches the current source version. */
export function nextFileTitle(
  command: FileWrite,
  repositoryId: string,
  latest: (Pick<FileSummary, 'title' | 'version'> & { repositoryId: string }) | undefined,
) {
  if (command.action === 'create') return latest ? undefined : command.title
  return latest?.repositoryId === repositoryId && latest.version === command.expectedVersion
    ? latest.title
    : undefined
}

/** A confirmed replay survives archival. An inconsistent receipt may never fall through to creation. */
export function filePublication(
  previous: Pick<FileRevision, 'fileId' | 'version' | 'file' | 'title'> | undefined,
  command: FileWrite,
  version: number,
  archived: boolean,
) {
  if (previous) {
    const path = replayedFilePath(previous, command, version)
    return path === undefined
      ? ({ action: 'conflict' } as const)
      : ({ action: 'replay', path } as const)
  }
  return archived ? ({ action: 'conflict' } as const) : ({ action: 'publish' } as const)
}
