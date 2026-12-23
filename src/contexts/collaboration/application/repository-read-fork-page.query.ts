import { orderedForks } from '../domain/repository-version-control-order.policy.ts'
import type {
  RepositoryAddresses,
  VersionView,
} from '../ports/outbound/repository-store.out-port.ts'

type Fork = VersionView['forks'][number]

/** Count only visible forks. Stop as soon as we have the requested page. */
export async function visibleForkPage<TActor extends { subject: string }>(
  actor: TActor,
  forks: ReadonlyArray<Fork>,
  input: { page: number; per_page: number; sort: string },
  addresses: RepositoryAddresses<TActor>,
) {
  const sorted = orderedForks(forks, input.sort)
  const items: Array<{ fork: Fork; username: string }> = []
  let skip = (input.page - 1) * input.per_page
  const batchSize = 16
  for (let offset = 0; offset < sorted.length; offset += batchSize) {
    const batch = sorted.slice(offset, offset + batchSize)
    const result = await addresses(actor, {
      subject: actor.subject,
      targets: batch.map((f) => ({ kind: 'Repository', id: f.repositoryId, ownerId: f.ownerId })),
    })
    if (result.status !== 'ok') return { status: 'forbidden', message: 'Forbidden' } as const
    for (const [i, fork] of batch.entries()) {
      const address = result.addresses[i]
      if (!address || address.slug !== fork.name) continue
      if (skip > 0) {
        skip--
        continue
      }
      items.push({ fork, username: address.username })
      if (items.length === input.per_page) return { status: 'ok', items } as const
    }
  }
  return { status: 'ok', items } as const
}
