import type { FileWrite } from '../../../../contracts/index.ts'

export type WriteFile = (
  command: FileWrite,
) => Promise<{ fileId: string; revisionId: string; version: number; path: string } | undefined>
