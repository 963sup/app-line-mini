import type { FixedFileReference } from './resource-information-asset.model.ts'
import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'

export type KnowledgeEntry = {
  id: string
  version: number
  title: string
  claim: string
  evidence: FixedFileReference
  verifiedBy?: string
  publishedBy?: string
  state: 'draft' | 'verified' | 'published' | 'withdrawn'
}

export type KnowledgeEntryCommand = { ownerId: string; repositoryId: string; id: string } & (
  | { action: 'read' }
  | { action: 'draft'; title: string; claim: string; evidence: KnowledgeEntry['evidence'] }
  | { action: 'verify' | 'publish' | 'withdraw'; version: number }
)

/** A candidate for disclosure still requires current repository read access and valid fixed evidence. */
export function canDiscloseKnowledge(entry: KnowledgeEntry, canManage: boolean) {
  return (
    entry.state === 'published' ||
    (canManage && (entry.state === 'draft' || entry.state === 'verified'))
  )
}

/** Uses a versioned state transition for verification, publication and withdrawal. An ID is scoped by the original owner and repository. */
export function changeKnowledgeEntry(
  current: KnowledgeEntry | undefined,
  command: Exclude<KnowledgeEntryCommand, { action: 'read' }>,
  subject: string,
): KnowledgeEntry | undefined {
  if (current && current.id !== command.id) return
  if (command.action === 'draft') {
    if (current)
      return current.state === 'draft' &&
        current.title === command.title &&
        current.claim === command.claim &&
        current.evidence.fileId === command.evidence.fileId &&
        current.evidence.revisionId === command.evidence.revisionId
        ? current
        : undefined
    return {
      id: command.id,
      title: command.title,
      claim: command.claim,
      evidence: command.evidence,
      version: 1,
      state: 'draft',
    }
  }
  if (!current || current.version !== command.version || !canAdvanceVersion(current.version)) return
  const precedingState = { verify: 'draft', publish: 'verified', withdraw: 'published' } as const
  if (current.state !== precedingState[command.action]) return
  const nextState = { verify: 'verified', publish: 'published', withdraw: 'withdrawn' } as const
  return {
    ...current,
    version: current.version + 1,
    state: nextState[command.action],
    ...(command.action === 'verify' && { verifiedBy: subject }),
    ...(command.action === 'publish' && { publishedBy: subject }),
  }
}
