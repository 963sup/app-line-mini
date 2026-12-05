import type { WikiRevision } from '../../../domain/wiki.ts'
export type WikiReader = {
  list: () => Promise<{ slug: string; version: number }[]>
  revision: (slug: string, version?: number) => Promise<WikiRevision | undefined>
}
