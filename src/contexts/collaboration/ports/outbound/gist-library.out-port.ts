import type { Gist, GistDecision } from '../../domain/gist-publication-gist.aggregate.ts'

/** change 在同一交易重讀快照與套用決策，帳戶不存在時回傳 not-found。 */
export interface GistLibrary {
  read: (owner: string) => Promise<{ name: string; gists: Array<Gist> } | undefined>
  change: (
    owner: string,
    decide: (gists: Array<Gist>) => GistDecision,
  ) => Promise<Exclude<GistDecision, { status: 'ok' }> | { status: 'ok'; id: string }>
}
