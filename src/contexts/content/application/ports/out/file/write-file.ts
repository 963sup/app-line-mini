import type { FileWrite } from '../../../../domain/file/file.ts'

export type WriteFile = (
  command: FileWrite,
) => Promise<{ fileId: string; revisionId: string; version: number; path: string } | undefined>
