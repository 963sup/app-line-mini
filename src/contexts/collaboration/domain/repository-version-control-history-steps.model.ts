import { readBlockDocument } from './repository-version-control-blocks.model.ts'
import type { ContentBlock } from './repository-version-control-blocks.model.ts'
import { reviewSteps, workName } from './repository-version-control-work-steps.model.ts'
import type { BlockSource } from './repository-version-control-issue-source.model.ts'
import type { Issue } from './repository-issue-read-model.model.ts'
import type { VersionState } from './repository-version-state.model.ts'

const normalize = (text: string) =>
  text.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase()
type Candidate = Pick<Issue, 'repositoryId' | 'sourceBlock' | 'number' | 'title' | 'closeReason'>

/** Compare declared copies against the pinned and current text, never by title alone.
 * The caller supplies fresh authorized repository views. This cannot authorize a write. */
export function historySteps(
  repositoryId: string,
  state: Pick<VersionState, 'branches' | 'commits'>,
  labels: ReadonlySet<string>,
  issues: ReadonlyArray<Candidate>,
  source: BlockSource,
) {
  const head = source.commitId
  if (
    !state.branches.some(
      (b) => b.repositoryId === repositoryId && b.name === source.branch && b.headCommitId === head,
    )
  )
    return
  const commits = new Map(state.commits.map((c) => [c.id, c]))
  const docs = new Map<string, Map<string, ContentBlock>>()
  function row(commitId: string, position: string) {
    const [docId, blockId] = position.split(':')
    const key = JSON.stringify([commitId, docId])
    if (!docs.has(key)) {
      const entry = commits
        .get(commitId)
        ?.snapshot.find((e) => e.kind === 'data' && e.resourceId === docId)
      const doc =
        entry?.kind === 'data' && entry.format === 'blocks'
          ? readBlockDocument(entry.content)
          : undefined
      const index = new Map<string, ContentBlock>()
      for (const block of doc?.rows ?? []) {
        const label = block.copyOrigin?.labelId
        if (
          label &&
          (!labels.has(label) ||
            !(doc?.labelIds.includes(label) || block.labelIds?.includes(label)))
        )
          continue
        index.set(block.id, block)
      }
      docs.set(key, index)
    }
    return docs.get(key)?.get(blockId)
  }
  const keyOf = (s: BlockSource) => s.documentId + ':' + s.blockId
  const current = row(head, keyOf(source))
  if (!current?.copyOrigin || typeof current.value !== 'string') return []
  const { templateKey, labelId } = current.copyOrigin
  const text = current.value
  const name = workName(text)
  const allowed = (title: string) =>
    reviewSteps(title, { kind: 'work', steps: [title] })?.steps.length
  if (!name || !allowed(name) || row(head, templateKey)?.value !== text) return []
  const existing = new Set<string>()
  const suggestions = new Map<string, { title: string; number: number }>()
  for (const issue of issues) {
    const pinned = issue.sourceBlock
    if (issue.repositoryId !== repositoryId || pinned?.branch !== source.branch) continue
    const position = keyOf(pinned)
    const title = normalize(issue.title)
    const now = row(head, position)
    if (
      position === keyOf(source) ||
      (now?.copyOrigin?.templateKey === templateKey && now.copyOrigin.labelId === labelId)
    ) {
      existing.add(title)
      continue
    }
    if (
      issue.closeReason !== 'completed' ||
      !title ||
      !allowed(issue.title) ||
      suggestions.has(title) ||
      now?.value !== text ||
      now.copyOrigin?.templateKey !== templateKey
    )
      continue
    const then = row(pinned.commitId, position)
    if (
      then?.value !== text ||
      then.copyOrigin?.templateKey !== templateKey ||
      then.copyOrigin.labelId !== now.copyOrigin.labelId ||
      row(pinned.commitId, templateKey)?.value !== text
    )
      continue
    suggestions.set(title, { title: issue.title, number: issue.number })
  }
  return [...suggestions].flatMap(([title, step]) => (existing.has(title) ? [] : [step]))
}
