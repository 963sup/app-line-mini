import type { RepositoryFeatures } from '../domain/repository-definition.factory.ts'
import { isResourceField } from '../../../core/resource/resource-input.core.ts'
import type { ResolveWriteOwner } from '../ports/outbound/repository-manage-repository.out-port.ts'
import {
  createRepository,
  repositoryName,
  validHomepage,
} from '../domain/repository-definition.factory.ts'
import type { RepositoryCreationPort } from '../ports/outbound/repository-create-repository.out-port.ts'

/** Establish the complete root repository after current owner authorization; replay belongs to the atomic port. */
export async function createRepositoryForActor(
  subject: string,
  input: {
    ownerId: string
    name: string
    description?: string
    isTemplate?: boolean
    features?: RepositoryFeatures
    homepage?: string
    requestId?: string
  },
  port: RepositoryCreationPort,
  facts: { id: string; at: number },
) {
  const name = repositoryName(input.name)
  if (
    (input.homepage !== undefined && !validHomepage(input.homepage)) ||
    (input.description !== undefined &&
      (typeof input.description !== 'string' || input.description.length > 512)) ||
    !name ||
    !isResourceField(input.ownerId)
  )
    return { status: 'invalid' } as const
  const access = await port.owner(subject, input.ownerId)
  if (!access) return { status: 'forbidden' } as const
  const creation = createRepository(
    {
      id: facts.id,
      name,
      features: input.features,
      homepage: input.homepage,
      description: input.description,
      owner: access.owner,
    },
    subject,
    facts.at,
  )
  const created = await port.create(
    input.isTemplate ? { ...creation, initialTemplate: true } : creation,
    subject,
    access.version,
    input.requestId,
  )
  return created
    ? ({ status: 'ok', repository: created } as const)
    : ({ status: 'conflict' } as const)
}

/** Only an owner may provision a root. Account ownership is independent of a grant on another repository. */
export async function repositoryCreationOwner(
  resolve: ResolveWriteOwner,
  subject: string,
  id: string,
) {
  const personal = id === subject
  const access = await resolve(subject, personal ? undefined : id)
  if (!access || access.id !== id) return
  return {
    owner: { id, kind: personal ? ('User' as const) : ('Organization' as const) },
    version: access.version,
  }
}
