import type { WikiRevision } from '../../domain/repository-wiki.aggregate.ts'

export type WikiReader = {
  list: () => Promise<Array<{ slug: string; version: number }>>
  revision: (slug: string, version?: number) => Promise<WikiRevision | undefined>
}
