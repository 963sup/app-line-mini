import type { FileWrite } from '../../contracts/resource-public.api.ts'

export type WriteFile = (
  command: FileWrite,
) => Promise<{ fileId: string; revisionId: string; version: number; path: string } | undefined>
