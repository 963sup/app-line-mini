import { decideKnowledge } from '../domain/resource-information-knowledge-entry.aggregate.ts'
import type { KnowledgeEntryCommand } from '../domain/resource-information-knowledge-entry.aggregate.ts'
import type { KnowledgeEntryDependencies } from '../ports/outbound/resource-knowledge-entry-store.out-port.ts'

/** All facts and evidence belong to this transaction attempt. */
export function operateKnowledgeEntry(
  subject: string,
  command: KnowledgeEntryCommand,
  dependencies: KnowledgeEntryDependencies,
) {
  return dependencies.unitOfWork.run(async (scope) => {
    const repository = await dependencies.repository(scope, command.repositoryId, subject)
    if (!repository || repository.ownerId !== command.ownerId)
      return { status: 'not-found' } as const
    const store = dependencies.store(scope, command, repository.ownerGeneration)
    const result = decideKnowledge(
      await store.read(),
      command,
      subject,
      repository.archived,
      repository.ownerAccess?.canManage === true,
    )
    if (result.status !== 'ok') return result
    if (
      result.record &&
      !(await dependencies.evidenceExists(scope, command.repositoryId, result.record.evidence))
    )
      return { status: result.missing } as const
    if (result.write) store.save(result.write)
    return result.record
      ? ({ status: 'ok', record: result.record } as const)
      : ({ status: 'ok' } as const)
  })
}
