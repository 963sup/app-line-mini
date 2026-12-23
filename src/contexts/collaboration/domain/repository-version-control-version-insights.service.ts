import { utcDayMs } from '../../../core/time/time-calendar-day.core.ts'
import {
  countLineChanges,
  lineChangeBudget,
} from './repository-version-control-line-changes.service.ts'
import {
  commitParents,
  compareCommits,
  isAncestor,
  reachableCommits,
} from './repository-version-control-commit.entity.ts'
import type { Commit } from './repository-version-control-commit.entity.ts'
import type { Branch } from './repository-version-control-branch.entity.ts'
import type { PullRequest } from './repository-review-pull-request.aggregate.ts'

const weekMs = 7 * utcDayMs

function weekOf(at: number) {
  const date = new Date(at)
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - date.getUTCDay())
}

export type VersionWeek = {
  week: number
  count: number
  added: number
  modified: number
  removed: number
  textAdded?: number | null
  textRemoved?: number | null
  contributions: number
  days: Array<number>
}
type Period = { from: number; until: number }
const emptyWeek = (week: number): VersionWeek => ({
  week,
  count: 0,
  added: 0,
  modified: 0,
  removed: 0,
  contributions: 0,
  days: Array<number>(7).fill(0),
})

/** Include the current UTC week; never manufacture activity outside the observed interval. */
export function versionWindow(weeks: 4 | 12 | 52, now: number): Period {
  return { from: weekOf(now) - (weeks - 1) * weekMs, until: now + 1 }
}

/** Resolve the exact reachable history, rejecting missing, cyclic or duplicate identities. */
export function reachableVersionHistory(commits: ReadonlyArray<Commit>, headId: string) {
  const map = new Map(commits.map((commit) => [commit.id, commit]))
  const head = map.get(headId)
  if (
    map.size !== commits.length ||
    !head ||
    !isAncestor(map, head.rootRepositoryId, head.id, head.id)
  )
    return undefined
  return reachableCommits(map, head.rootRepositoryId, headId)
}

/** Statistics use only retained reachable history. Zero-fill weeks after recorded history starts. */
export function summarizeVersionHistory(
  commits: ReadonlyArray<Commit>,
  headId: string,
  period: Period,
  includeLines = false,
) {
  const history = reachableVersionHistory(commits, headId)
  if (
    !history ||
    !Number.isFinite(period.from) ||
    !Number.isFinite(period.until) ||
    period.until <= period.from ||
    period.until - period.from > 53 * weekMs
  )
    return undefined
  const coverageStart = Math.min(...history.map((commit) => commit.committedAt))
  const from = Math.max(period.from, coverageStart)
  const weeks = new Map<number, VersionWeek>()
  const authors = new Map<
    string,
    {
      id: string
      count: number
      added: number
      modified: number
      removed: number
      weeks: Map<number, VersionWeek>
    }
  >()
  const map = new Map(history.map((commit) => [commit.id, commit]))
  if (from < period.until) {
    for (let week = weekOf(from); week <= weekOf(period.until - 1); week += weekMs)
      weeks.set(week, emptyWeek(week))
  }
  const entries = []
  const lineBudget = lineChangeBudget()
  const lineTotals = new Map<number, { added: number; removed: number } | null>()
  for (const commit of history) {
    if (
      commit.committedAt < from ||
      commit.committedAt >= period.until ||
      commitParents(commit).length > 1
    )
      continue
    const week = weekOf(commit.committedAt)
    const parent = commit.parentId ? map.get(commit.parentId) : undefined
    const diff = parent
      ? compareCommits(parent, commit)
      : commit.snapshot.map((after) => ({ kind: 'added' as const, after }))
    if (!diff) return undefined
    const changes = { added: 0, modified: 0, removed: 0 }
    for (const change of diff) changes[change.kind]++
    const lines = includeLines ? countLineChanges(diff, lineBudget) : null
    if (includeLines && lineTotals.get(week) !== null) {
      const prior = lineTotals.get(week) ?? { added: 0, removed: 0 }
      lineTotals.set(
        week,
        lines ? { added: prior.added + lines.added, removed: prior.removed + lines.removed } : null,
      )
    }
    entries.push({ commit, week, changes, lines })
    const bucket = weeks.get(week)!
    bucket.count++
    bucket.days[new Date(commit.committedAt).getUTCDay()]++
    bucket.added += changes.added
    bucket.modified += changes.modified
    bucket.removed += changes.removed
    // Empty snapshots may be real deletions. Exclude only commits with no changes.
    if (!diff.length) continue
    bucket.contributions++
    const author = authors.get(commit.authorId) ?? {
      id: commit.authorId,
      count: 0,
      added: 0,
      modified: 0,
      removed: 0,
      weeks: new Map<number, VersionWeek>(),
    }
    const row = author.weeks.get(week) ?? emptyWeek(week)
    if (includeLines) {
      row.textAdded = lines && row.textAdded !== null ? (row.textAdded ?? 0) + lines.added : null
      row.textRemoved =
        lines && row.textRemoved !== null ? (row.textRemoved ?? 0) + lines.removed : null
    }
    row.count++
    row.contributions++
    row.days[new Date(commit.committedAt).getUTCDay()]++
    row.added += changes.added
    row.modified += changes.modified
    row.removed += changes.removed
    author.count++
    author.added += changes.added
    author.modified += changes.modified
    author.removed += changes.removed
    author.weeks.set(week, row)
    authors.set(author.id, author)
  }
  return {
    entries: entries.sort(
      (a, b) =>
        b.commit.committedAt - a.commit.committedAt || a.commit.id.localeCompare(b.commit.id),
    ),
    lineTotals,
    documents: entries.reduce(
      (sum, { changes }) => ({
        added: sum.added + changes.added,
        modified: sum.modified + changes.modified,
        removed: sum.removed + changes.removed,
      }),
      { added: 0, modified: 0, removed: 0 },
    ),
    lines:
      !includeLines || entries.some((e) => !e.lines)
        ? null
        : entries.reduce(
            (sum, e) => ({
              added: sum.added + (e.lines?.added ?? 0),
              removed: sum.removed + (e.lines?.removed ?? 0),
            }),
            { added: 0, removed: 0 },
          ),
    coverageStart,
    from,
    until: period.until,
    weeks: [...weeks.values()],
    authors: [...authors.values()]
      .map(({ weeks: rows, ...author }) => ({
        ...author,
        weeks: [...weeks.keys()].map((week) => rows.get(week) ?? emptyWeek(week)),
      }))
      .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id)),
  }
}

/** Compute a local, DAG in parent-before-child order; labels are exact HEAD references. */
export function versionGraph(
  commits: ReadonlyArray<Commit>,
  branches: ReadonlyArray<Branch>,
  defaultBranch: string,
) {
  const first = branches.find((branch) => branch.name === defaultBranch)
  if (!first || new Set(branches.map((branch) => branch.name)).size !== branches.length)
    return undefined
  if (first.headCommitId === null && branches.length === 1 && commits.length === 0)
    return { nodes: [], lanes: 0, edges: [] }
  const map = new Map(commits.map((commit) => [commit.id, commit]))
  if (
    map.size !== commits.length ||
    commits.filter((commit) => commit.parentId === null).length !== 1
  )
    return undefined
  const nodes: Array<{ commit: Commit; lane: number; row: number; branches: Array<string> }> = []
  const placed = new Map<string, (typeof nodes)[number]>()
  const ordered = [
    first,
    ...branches.filter((branch) => branch !== first).sort((a, b) => a.name.localeCompare(b.name)),
  ]
  let lanes = 0
  const continued = new Set<string>()
  function place(headId: string, root: string) {
    if (!isAncestor(map, root, headId, headId)) return false
    const history = reachableVersionHistory(commits, headId)!
    const missing = history.filter((commit) => !placed.has(commit.id))
    if (!missing.length) return true
    for (const commit of missing) {
      const parent = commit.parentId ? placed.get(commit.parentId) : undefined
      const lane = parent && !continued.has(parent.commit.id) ? parent.lane : lanes++
      if (parent && lane === parent.lane) continued.add(parent.commit.id)
      const node = { commit, lane, row: nodes.length, branches: [] as Array<string> }
      nodes.push(node)
      placed.set(commit.id, node)
    }
    return true
  }
  for (const branch of ordered) {
    if (
      branch.rootRepositoryId !== first.rootRepositoryId ||
      !branch.headCommitId ||
      !place(branch.headCommitId, first.rootRepositoryId)
    )
      return undefined
    placed.get(branch.headCommitId)!.branches.push(branch.name)
  }
  // Retained commits not currently pointed to remain visible; no invented links.
  for (const commit of commits)
    if (!placed.has(commit.id) && !place(commit.id, first.rootRepositoryId)) return undefined
  return {
    nodes,
    lanes,
    edges: nodes.flatMap((node) =>
      commitParents(node.commit).map((parent) => ({ from: node.commit.id, to: parent })),
    ),
  }
}

/** Version activity is explicitly separate from issue activity; copied commits are not new pushes. */
export function summarizeVersionPulse(
  commits: ReadonlyArray<Commit>,
  pulls: ReadonlyArray<PullRequest>,
  repositoryId: string,
  period: Period,
) {
  const isWithinInsightPeriod = (at: number) => at >= period.from && at < period.until
  const own = commits.filter(
    (commit) => commit.repositoryId === repositoryId && isWithinInsightPeriod(commit.committedAt),
  )
  const activity: Array<{ pull: PullRequest; at: number; kind: 'opened' | 'merged' | 'closed' }> =
    []
  // For simultaneous events, show the resulting state before the event that opened the pull.
  const priority = { opened: 0, closed: 1, merged: 2 }
  const counts = { opened: 0, merged: 0, closed: 0 }
  for (const pull of pulls) {
    if (pull.repositoryId !== repositoryId) continue
    const record = (kind: keyof typeof counts, at: number) => {
      if (!isWithinInsightPeriod(at)) return
      counts[kind]++
      activity.push({ pull, at, kind })
    }
    record('opened', pull.createdAt)
    if (pull.state === 'merged') record('merged', pull.mergedAt)
    for (const event of pull.closedHistory ?? []) record('closed', event.at)
    if (pull.state === 'closed') record('closed', pull.closedAt)
  }
  return {
    commits: new Set(own.map((commit) => commit.id)).size,
    contributors: new Set(own.map((commit) => commit.authorId)).size,
    ...counts,
    activity: activity.sort(
      (a, b) => b.at - a.at || b.pull.number - a.pull.number || priority[b.kind] - priority[a.kind],
    ),
  }
}
