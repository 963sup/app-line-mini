import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import { changeGist, visibleGists } from '../domain/gist-publication-gist.aggregate.ts'
import type { GistMutation } from '../domain/gist-publication-gist.aggregate.ts'
import type { GistLibrary } from '../ports/outbound/gist-library.out-port.ts'

/** 查閱以查閱者身分套用可見性，變更只能操作自己的資料庫存。 */
export async function manageGists(
  subject: string,
  input: { action: 'list'; owner?: string } | (GistMutation & { subject: string }),
  library: GistLibrary,
  newId: () => string,
  now: () => number,
) {
  if (input.action === 'list') {
    const owner = input.owner ?? subject
    const snapshot = await library.read(owner)
    if (!snapshot) return { status: 'not-found' } as const
    return {
      status: 'ok',
      owner,
      name: snapshot.name,
      gists: visibleGists(snapshot.gists, owner, subject),
    } as const
  }
  if (!matchesRequiredSubject(subject, input.subject)) return { status: 'forbidden' } as const
  return library.change(subject, (gists) => changeGist(gists, input, newId, now))
}
