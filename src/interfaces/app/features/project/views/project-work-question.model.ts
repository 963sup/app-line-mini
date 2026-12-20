import { traceWork } from './project-trace-work.model.ts'
import type { IssueProjectItem } from '../../../../../contexts/collaboration/contracts/project-client.api.ts'

// A resource can locate work but cannot manufacture a dependency.
export function evidenceGroups(items: ReadonlyArray<IssueProjectItem>) {
  const groups = new Map<string, { label: string; items: Array<IssueProjectItem> }>()
  for (const item of items) {
    function include(identity: Array<string>, caption: string) {
      const key = JSON.stringify([item.repositoryId, ...identity])
      const group = groups.get(key) ?? { label: item.repositoryName + ' · ' + caption, items: [] }
      group.items.push(item)
      groups.set(key, group)
    }
    const position = item.graph?.source
    if (position)
      include(
        ['block', position.branch, position.commitId, position.documentId, position.blockId],
        position.documentId +
          ' · ' +
          position.blockId +
          ' @' +
          position.branch +
          ' ' +
          position.commitId.slice(0, 8),
      )
    for (const proof of item.graph?.evidence ?? [])
      include(['file', proof.fileId, proof.revisionId], proof.title + ' · v' + proof.version)
    const milestone = item.milestone
    if (milestone)
      include(['milestone', milestone.id], '#' + milestone.number + ' · ' + milestone.title)
  }
  return groups
}

const normalize = (s: string) => s.normalize('NFKC').trim().toLowerCase().replace(/\s+/gu, ' ')

/** A small, explicit grammar. Unknown site names never fall back to a global search. */
export function askWork(items: ReadonlyArray<IssueProjectItem>, question: string) {
  const input = normalize(question)
    .replace(/[?。]+$/u, '')
    .trim()
  const direct = /^(.+?)被(?:什麼|哪些工作)阻擋$/u.exec(input) ?? /^what blocks (.+)$/u.exec(input)
  const sites =
    /^(?:\d+ *個地點中, *哪些(?:地點)?|哪些地點)因為(.+?)未完成而無法(.+)$/u.exec(input) ??
    /^which sites have (.+?) blocking (.+)$/u.exec(input)
  const progress =
    /^哪些地點(?:還沒|尚未|未)完成(.+)$/u.exec(input) ??
    /^which sites have unfinished (.+)$/u.exec(input)
  const phrase = (direct?.[1] ?? sites?.[2] ?? progress?.[1])?.trim()
  const cause = sites?.[1].trim()
  if (!phrase || cause === '') return { status: 'syntax' } as const
  const positioned = items.flatMap((item) => {
    const position = item.workPosition
    return position
      ? [{ item, labelId: position.labelId, name: normalize(position.labelName) }]
      : []
  })
  const location =
    direct &&
    positioned
      .map(({ name }) => name)
      .filter((name) => name && phrase.startsWith(name + ' '))
      .sort((a, b) => b.length - a.length)[0]
  if (direct && !location) return { status: 'missing' } as const
  const title = location ? phrase.slice(location.length).trim() : phrase
  const groups = new Map<string, Array<IssueProjectItem>>()
  for (const { item, labelId, name } of positioned) {
    if (location && name !== location) continue
    if (!normalize(item.title).includes(title)) continue
    const key = JSON.stringify([item.repositoryId, labelId])
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  const matches = [...groups.values()].map((group) => {
    const exact = group.filter((i) => normalize(i.title) === title)
    return exact.length ? exact : group
  })
  const roots = matches.flat()
  if (!roots.length) return { status: 'missing' } as const
  if (progress)
    return {
      status: 'ok',
      paths: roots.filter((i) => i.closeReason !== 'completed').map((i) => [i]),
      truncated: false,
    } as const
  if ((direct && roots.length > 1) || matches.some((group) => group.length > 1))
    return { status: 'ambiguous', choices: roots } as const
  const result = traceWork(
    items,
    roots.map((item) => item.issueId),
    'upstream',
  )
  return {
    status: 'ok',
    ...result,
    paths: cause
      ? result.paths.filter((path) => normalize(path[path.length - 1].title).includes(cause))
      : result.paths,
  } as const
}
