import type { FixedFileReference } from './resource-information-asset.vo.ts'
import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'

export type KnowledgeEntry = Readonly<{
  id: string
  version: number
  title: string
  claim: string
  evidence: FixedFileReference
  verifiedBy?: string
  publishedBy?: string
  state: 'draft' | 'verified' | 'published' | 'withdrawn'
}>

export type KnowledgeEntryCommand = { ownerId: string; repositoryId: string; id: string } & (
  | { action: 'read' }
  | { action: 'draft'; title: string; claim: string; evidence: KnowledgeEntry['evidence'] }
  | { action: 'verify' | 'publish' | 'withdraw'; version: number }
)

/** Uses a versioned state transition for verification, publication and withdrawal. An ID is scoped by the original owner and repository. */
function changeKnowledgeEntry(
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

/** A candidate for disclosure still requires current repository read access and valid fixed evidence. */
function canDiscloseKnowledge(entry: KnowledgeEntry, canManage: boolean) {
  return (
    entry.state === 'published' ||
    (canManage && (entry.state === 'draft' || entry.state === 'verified'))
  )
}

/** Decide disclosure and the required write from one authorized snapshot. Never load evidence for denied requests. */
export function decideKnowledge(
  current: KnowledgeEntry | null | undefined,
  command: KnowledgeEntryCommand,
  subject: string,
  archived: boolean,
  canManage: boolean,
) {
  if (current === null) return { status: 'not-found' } as const
  if (command.action === 'read') {
    if (!current || current.id !== command.id || !canDiscloseKnowledge(current, canManage))
      return { status: 'not-found' } as const
    return { status: 'ok', record: current, missing: 'not-found' } as const
  }
  if (archived || !canManage) return { status: 'forbidden' } as const
  const next = changeKnowledgeEntry(current, command, subject)
  if (!next) return { status: 'conflict' } as const
  const write = next === current ? undefined : next
  if (command.action === 'withdraw') return { status: 'ok', write } as const
  return { status: 'ok', record: next, write, missing: 'invalid' } as const
}
