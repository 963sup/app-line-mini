import { run } from '../../../../../contexts/governance/adapters/inbound/functions/iam/addresses/list-addresses.functions'
import { repositoryApiPath } from '../../../../../contexts/collaboration/contracts/repository-client.api'

export async function repositoryApiRoot(subject: string, ownerId: string, repositoryId: string) {
  const result = await run({
    data: { subject, targets: [{ kind: 'Repository', ownerId, id: repositoryId }] },
  })
  if (result.status !== 'ok') throw result
  const address = result.addresses[0]
  if (!address?.slug) throw Error('Repository has no public address')
  return repositoryApiPath(address.username, address.slug)
}
