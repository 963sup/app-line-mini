import { changeKnowledgeEntry } from './resource-information-knowledge-entry.aggregate.ts'
import type {
  KnowledgeEntry,
  KnowledgeEntryCommand,
} from './resource-information-knowledge-entry.aggregate.ts'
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
