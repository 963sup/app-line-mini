import { repositoryPathName } from '../../../core/resource/resource-location.core.ts'
import { publicAccountTitle } from '../domain/organization-account-governance-access.policy.ts'
import { accessSlug, enterpriseNames } from './organization-slug.command.ts'
import { boundUsername } from './organization-read-username.query.ts'
import type { UsernameReader } from '../ports/outbound/organization-username-store.out-port.ts'
import type { SlugStore } from '../ports/outbound/organization-slug-store.out-port.ts'
import type { GovernedAccount } from '../domain/organization-account-governed-account.entity.ts'

export async function readPublicAccountSummary(
  id: string,
  read: (id: string) => Promise<GovernedAccount | undefined>,
) {
  const title = publicAccountTitle(id, await read(id))
  return title === undefined
    ? ({ status: 'not-found' } as const)
    : ({ status: 'ok', title } as const)
}

/** A valid address is not a disclosure grant. Recheck the current source in this snapshot. */
export async function readAddressSummary(
  input: { accountId: string } | { enterprise: string } | { username: string; slug?: string },
  sources: {
    byName?: (ownerId: string, key: string) => Promise<{ id: string; ownerId: string } | undefined>
    names: UsernameReader
    slugs: SlugStore
    readAccount: (id: string) => Promise<GovernedAccount | undefined>
    repository: (id: string) => Promise<
      | {
          ownerId: string
          ownerGeneration: number
          publicSummary: boolean
          name: string
        }
      | undefined
    >
  },
) {
  const missing = { status: 'not-found' } as const
  const summary = (id: string) => readPublicAccountSummary(id, sources.readAccount)
  if ('accountId' in input) return summary(input.accountId)
  const store = sources.slugs
  if ('enterprise' in input) {
    const result = await accessSlug(
      { action: 'resolve', slug: input.enterprise },
      enterpriseNames,
      'enterprises',
      store,
      (id) => Promise.resolve('enterprise:' + id),
    )
    return result.status === 'ok' ? summary('enterprise:' + result.id) : missing
  }
  const address = await boundUsername(input.username, sources.names)
  if (!address) return missing
  const { target: owner, username } = address
  if (input.slug === undefined) return owner.kind === 'Organization' ? summary(owner.id) : missing
  const key = repositoryPathName(input.slug)
  if (!key) return missing
  const named = await sources.byName?.(owner.id, key)
  if (named) {
    const record = await sources.repository(named.id)
    return record?.publicSummary && record.ownerId === named.ownerId
      ? { status: 'ok' as const, title: record.name }
      : missing
  }
  let title: string | undefined
  const result = await accessSlug(
    { action: 'resolve', slug: input.slug },
    { owner, collection: 'Repository' },
    username,
    store,
    async (id) => {
      const record = await sources.repository(id)
      if (!record?.publicSummary || record.ownerId !== owner.id) return
      title = record.name
      return String(record.ownerGeneration)
    },
  )
  return result.status === 'ok' && title ? { status: 'ok' as const, title } : missing
}
