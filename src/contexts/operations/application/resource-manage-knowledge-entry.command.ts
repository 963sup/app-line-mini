import {
  canDiscloseKnowledge,
  changeKnowledgeEntry,
} from '../domain/resource-information-knowledge-entry.model.ts'
import type {
  KnowledgeEntry,
  KnowledgeEntryCommand,
} from '../domain/resource-information-knowledge-entry.model.ts'
import type {
  KnowledgeEntryDependencies,
  KnowledgeEntryStore,
} from './resource-knowledge-entry-store.out-port.ts'

/** Authorization facts and the versioned record must come from the same transaction. */
async function manageKnowledgeEntry(
  command: KnowledgeEntryCommand,
  { canManage, archived, subject }: { canManage: boolean; archived: boolean; subject: string },
  store: KnowledgeEntryStore,
  evidenceExists: (reference: KnowledgeEntry['evidence']) => Promise<boolean>,
) {
  const current = await store.read()
  if (current === null) return { status: 'not-found' } as const
  if (command.action === 'read') {
    if (!current || current.id !== command.id) return { status: 'not-found' } as const
    if (!canDiscloseKnowledge(current, canManage)) return { status: 'not-found' } as const
    if (!(await evidenceExists(current.evidence))) return { status: 'not-found' } as const
    return { status: 'ok', record: current } as const
  }
  if (archived || !canManage) return { status: 'forbidden' } as const
  const next = changeKnowledgeEntry(current, command, subject)
  if (!next) return { status: 'conflict' } as const
  if (command.action !== 'withdraw' && !(await evidenceExists(next.evidence)))
    return { status: 'invalid' } as const
  if (next !== current) store.save(next)
  if (!canDiscloseKnowledge(next, canManage)) return { status: 'ok' } as const
  return { status: 'ok', record: next } as const
}

/** Application selects the joint consistency boundary; every attempt re-reads source facts. */
export function operateKnowledgeEntry(
  subject: string,
  command: KnowledgeEntryCommand,
  dependencies: KnowledgeEntryDependencies,
) {
  return dependencies.unitOfWork.run(async (scope) => {
    const repository = await dependencies.repository(scope, command.repositoryId, subject)
    if (!repository || repository.ownerId !== command.ownerId)
      return { status: 'not-found' } as const
    return manageKnowledgeEntry(
      command,
      {
        canManage: repository.ownerAccess?.canManage === true,
        archived: repository.archived,
        subject,
      },
      dependencies.store(scope, command, repository.ownerGeneration),
      (ref) => dependencies.evidenceExists(scope, command.repositoryId, ref),
    )
  })
}
