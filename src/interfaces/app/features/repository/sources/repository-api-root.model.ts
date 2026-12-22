import { run } from '../../../../../contexts/governance/adapters/inbound/functions/iam/addresses/list-addresses.functions'
import { repositoryApiPath } from '../../../../../contexts/collaboration/contracts/repository-client.api'

export async function repositoryAddress(subject: string, ownerId: string, repositoryId: string) {
  const result = await run({
    data: { subject, targets: [{ kind: 'Repository', ownerId, id: repositoryId }] },
  })
  if (result.status !== 'ok') throw result
  const address = result.addresses[0]
  if (!address?.slug) throw Error('Repository has no public address')
  return { owner: address.username, repo: address.slug }
}

export async function repositoryApiRoot(subject: string, ownerId: string, repositoryId: string) {
  const { owner, repo } = await repositoryAddress(subject, ownerId, repositoryId)
  return repositoryApiPath(owner, repo)
}
