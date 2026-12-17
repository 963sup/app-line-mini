import { createRepository, repositoryName } from '../../../domain/repository/repository.ts'
import type { RepositoryCreationPort } from '../../ports/out/repository/create-repository.ts'

/** Establish the complete root repository after current owner authorization; replay belongs to the atomic port. */
export async function createRepositoryForActor(
  subject: string,
  input: { ownerId: string; name: string; requestId?: string },
  port: RepositoryCreationPort,
  facts: { id: string; at: number },
) {
  const name = repositoryName(input.name)
  if (!name || !input.ownerId.trim()) return { status: 'invalid' } as const
  const access = await port.owner(subject, input.ownerId)
  if (!access) return { status: 'forbidden' } as const
  const creation = createRepository({ id: facts.id, name, owner: access.owner }, subject, facts.at)
  const created = await port.create(creation, subject, access.version, input.requestId)
  return created
    ? ({ status: 'ok', repository: created } as const)
    : ({ status: 'conflict' } as const)
}
