import { parseRepositoryNamespace, repositoryPaths } from '../domain/repository-address.vo.ts'
import { parseWorkReference } from '../domain/repository-work-number.vo.ts'

type Address = { owner: string; repo: string }
type Resolved = { ownerId: string; id: string; username: string; slug: string }
export async function readRepositoryAddress(
  input: Address & { ref?: string },
  sources: {
    resolve: (target: Address) => Promise<Resolved | undefined>
    issue: (target: Resolved, number: number) => Promise<boolean>
    pull: (target: Resolved, number: number) => Promise<boolean>
  },
) {
  const missing = { status: 'not-found' } as const
  const ref = input.ref === undefined ? undefined : parseWorkReference(input.ref)
  if (input.ref !== undefined && !ref) return { status: 'invalid' } as const
  const address = parseRepositoryNamespace(input.owner, input.repo)
  if (!address) return { status: 'invalid' } as const
  const current = await sources.resolve(address)
  if (!current) return missing
  const target =
    ref?.owner && ref.repo ? await sources.resolve({ owner: ref.owner, repo: ref.repo }) : current
  if (!target) return missing
  const { username, slug, id } = target
  const full_name = username + '/' + slug
  const base = { status: 'ok', id, name: slug, owner: { login: username }, full_name } as const
  const { url, html_url: path } = repositoryPaths(username, slug)
  if (!ref) return { ...base, url, html_url: path }
  const { number } = ref
  const [issue, pull] = await Promise.all([
    sources.issue(target, number),
    sources.pull(target, number),
  ])
  if (issue && pull) return { status: 'conflict' } as const
  if (!issue && !pull) return missing
  return {
    ...base,
    number,
    kind: pull ? ('pull' as const) : ('issue' as const),
    url: url + (pull ? '/pulls/' : '/issues/') + number,
    html_url: path + (pull ? '/pull/' : '/issues/') + number,
  }
}
