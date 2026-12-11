import assert from 'node:assert/strict'
import test from 'node:test'
import { createCommit, type Commit } from '../../domain/commits/commit.ts'
import { summarizeVersionHistory } from '../../domain/commits/version-insights.ts'

test('weekly version insights count reachable facts, not other branch heads or guessed history', () => {
  const root = 'repo'
  const initial = createCommit(
    {
      id: 'a',
      repositoryId: root,
      rootRepositoryId: root,
      authorId: 'u',
      committedAt: Date.UTC(2026, 11, 6),
      message: 'init',
      snapshot: [],
    },
    null,
  )!
  const b = createCommit(
    {
      ...initial,
      id: 'b',
      authorId: 'v',
      committedAt: Date.UTC(2026, 11, 7),
      snapshot: [
        {
          kind: 'data',
          resourceId: 'doc',
          sourceRepositoryId: root,
          revisionId: 'b',
          content: 'first',
        },
      ],
    },
    initial,
  )!
  const c = createCommit(
    { ...initial, id: 'c', authorId: 'v', committedAt: Date.UTC(2026, 11, 13), snapshot: [] },
    b,
  )!
  const other = createCommit({ ...initial, id: 'other', snapshot: [] }, initial)!
  const commits: Commit[] = [initial, b, c, other]
  assert.deepEqual(summarizeVersionHistory(commits, c.id), {
    weeks: [
      { week: Date.UTC(2026, 11, 6), count: 2, added: 1, modified: 0, removed: 0 },
      { week: Date.UTC(2026, 11, 13), count: 1, added: 0, modified: 0, removed: 1 },
    ],
    authors: [
      { id: 'v', count: 2 },
      { id: 'u', count: 1 },
    ],
  })
  assert.equal(summarizeVersionHistory([c], c.id), undefined)
})
