import * as v from 'valibot'
import { contract } from '../../src/contexts/project/contracts/operations/project/list-my-projects.contract.ts'
import { traceWork } from '../../src/app/features/project/views/trace-work.ts'
import { askWork, evidenceGroups } from '../../src/app/features/project/views/work-question.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { workMatrix } from '../../src/app/features/project/views/work-matrix.ts'
import { selectProjectItems } from '../../src/app/features/project/views/select-project-items.ts'
import type { IssueProjectItem, ProjectItem } from '../../src/contexts/project/contracts/client.ts'

void test('Project layouts share title filter, deterministic ordering and original item identity', () => {
  const items: Array<ProjectItem> = [
    { id: 'z', kind: 'draft', title: 'Beta' },
    { id: 'b', kind: 'draft', title: 'Alpha' },
    { id: 'a', kind: 'draft', title: 'Alpha' },
    { id: 'c', kind: 'draft', title: 'Other' },
  ]
  const ids = (filter: string, sort: 'source' | 'asc' | 'desc') =>
    selectProjectItems(items, { filter, sort }).map((item) => item.id)
  assert.deepEqual(ids('', 'source'), ['z', 'b', 'a', 'c'])
  assert.deepEqual(ids('ALPHA', 'source'), ['b', 'a'])
  assert.deepEqual(ids('', 'asc'), ['a', 'b', 'z', 'c'])
  assert.deepEqual(ids('', 'desc'), ['c', 'z', 'a', 'b'])
  assert.deepEqual(ids('missing', 'source'), [])
  assert.deepEqual(
    items.map((item) => item.id),
    ['z', 'b', 'a', 'c'],
  )
  assert.equal(selectProjectItems(items, { filter: 'beta', sort: 'asc' })[0], items[0])
})

void test('matrix separates repositories and stable template coordinates, counting only mapped visible issues', () => {
  const first = {
    kind: 'issue',
    id: 'a',
    issueId: 'a',
    repositoryId: 'r',
    repositoryOwnerId: 'me',
    repositoryName: 'site',
    title: 'same',
    closeReason: 'completed',
    number: 1,
    workPosition: { templateKey: 'doc:1', labelId: 'x', labelName: 'A' },
  } as const
  const items: Array<ProjectItem> = [
    first,
    { ...first, id: 'b', issueId: 'b', number: 2, closeReason: null, title: 'renamed' },
    {
      ...first,
      id: 'c',
      issueId: 'c',
      number: 3,
      closeReason: 'duplicate',
      workPosition: { ...first.workPosition, templateKey: 'doc:2' },
    },
    { ...first, id: 'd', issueId: 'd', repositoryId: 's' },
    { id: 'z', kind: 'draft', title: 'same' },
    { ...first, id: 'e', issueId: 'e', number: 4, workPosition: undefined },
  ]
  const m = workMatrix(items)
  assert.deepEqual(
    [m.total, m.completed, m.sections.size, m.unmapped.map((i) => i.id)],
    [4, 2, 2, ['z', 'e']],
  )
  const local = m.sections.get('r')
  assert.equal(local?.columns.size, 2)
  assert.deepEqual(local.rows.get('x')?.cells.get('doc:1')?.items, items.slice(0, 2))
  assert.equal(
    workMatrix(selectProjectItems(items, { filter: 'renamed', sort: 'asc' })).completed,
    0,
  )
})

void test('Only explicit, visible, open dependency paths answer site questions', () => {
  function node(id: string, title: string, next?: string): IssueProjectItem {
    return {
      id,
      issueId: id,
      kind: 'issue',
      title,
      repositoryId: 'r',
      repositoryName: 'Repo',
      repositoryOwnerId: 'actor',
      number: 1,
      closeReason: null,
      workPosition: { templateKey: 'doc:' + id, labelId: 'a', labelName: 'A01' },
      graph: {
        open: true,
        evidence: [],
        outgoing: next ? [{ kind: 'blocks', targetId: next }] : [],
      },
    }
  }
  const start = node('a', '下車', 'b'),
    middle = node('b', '搬運', 'c'),
    end = node('c', '定位', 'a')
  const items = [start, middle, end]
  const answers = (q: string) => {
    const result = askWork(items, q)
    assert.equal(result.status, 'ok')
    return result.paths.map((path) => path.map((i) => i.issueId).join(''))
  }
  assert.deepEqual(answers('A01 定位被什麼阻擋？'), ['cb', 'cba'])
  assert.deepEqual(answers('26 個地點中，哪些因為搬運未完成而無法定位？'), ['cb'])
  assert.deepEqual(answers('Which sites have 下車 blocking 定位?'), ['cba'])
  assert.deepEqual(answers('哪些地點還沒完成搬運？'), ['b'])
  assert.equal(askWork(items, 'A02 定位被什麼阻擋？').status, 'missing')
  assert.equal(
    askWork([...items, { ...end, issueId: 'd', repositoryId: 's' }], 'A01 定位被什麼阻擋？').status,
    'ambiguous',
  )
  assert.equal(askWork(items, '明天需要多少人？').status, 'syntax')
  assert.equal(askWork(items, '哪些地點因為　未完成而無法定位？').status, 'syntax')
  assert.deepEqual(traceWork([start, end], ['c'], 'upstream').paths, [])
  const fork = node('d', '卸料', 'c')
  const origin = node('e', '運送', 'b')
  origin.graph!.outgoing.push({ kind: 'blocks', targetId: 'd' })
  assert.deepEqual(
    traceWork(
      [origin, middle, fork, { ...end, workPosition: undefined }],
      ['e'],
      'downstream',
    ).paths.map((path) => path.map((item) => item.issueId).join('')),
    ['eb', 'ed', 'ebc'],
  )
  assert.equal(
    askWork([{ ...end, workPosition: undefined }], '哪些地點還沒完成定位？').status,
    'missing',
  )
  middle.graph!.open = false
  assert.deepEqual(answers('A01 定位被什麼阻擋？'), [])
  middle.graph!.outgoing[0].kind = 'sub-issue'
  assert.equal(traceWork(items, ['c'], 'parent').paths.length, 1)
  const chain = Array.from({ length: 6 }, (_, i) => node(String(i), 'Task', String(i + 1)))
  assert.equal(traceWork(chain, ['0'], 'downstream').truncated, true)
  assert.equal(traceWork(chain.slice(0, 5), ['0'], 'downstream').truncated, false)
})

void test('26 sites × 18 tasks keep file revisions, location and explicit causes separate', () => {
  const items = Array.from({ length: 468 }, (_, i): IssueProjectItem => {
    const labelId = 'A' + String(Math.floor(i / 18) + 1).padStart(2, '0')
    const index = i % 18
    return {
      id: String(i),
      issueId: String(i),
      repositoryId: 'r',
      repositoryName: 'Repo',
      repositoryOwnerId: 'me',
      kind: 'issue',
      number: i + 1,
      title: ['下車', '搬運', '定位'][index] ?? '工項' + index,
      closeReason: null,
      workPosition: { labelId, labelName: labelId, templateKey: 'd:' + index },
      graph: {
        open: true,
        outgoing: index < 2 ? [{ kind: 'blocks', targetId: String(i + 1) }] : [],
        evidence:
          index === 0 ? [{ title: 'Spec', fileId: 'file', revisionId: 'r1', version: 1 }] : [],
      },
    }
  })
  const answer = askWork(items, '26 個地點中，哪些因為搬運未完成而無法定位？')
  assert.equal(answer.status, 'ok')
  assert.equal(answer.truncated, false)
  assert.equal(answer.paths.length, 26)
  assert.ok(
    answer.paths.every(
      ([to, from]) =>
        to.title === '定位' &&
        from.title === '搬運' &&
        from.workPosition?.labelId === to.workPosition?.labelId,
    ),
  )
  const another = { ...items[0], repositoryId: 'second', issueId: 'other' }
  const groups = evidenceGroups([...items, another])
  assert.deepEqual(
    [...groups.values()].map((g) => g.items.length),
    [26, 1],
  )
})

void test('Project accepts only published Issue states and requires positive open evidence at both ends', () => {
  const item: IssueProjectItem = {
    kind: 'issue',
    id: 'item',
    issueId: 'source',
    number: 1,
    title: 'Source',
    repositoryId: 'r',
    repositoryOwnerId: 'actor',
    repositoryName: 'R',
    closeReason: null,
    graph: { open: true, evidence: [], outgoing: [{ kind: 'blocks', targetId: 'end' }] },
  }
  const target: IssueProjectItem = {
    ...item,
    id: 'target',
    issueId: 'end',
    graph: { open: true, evidence: [], outgoing: [] },
  }
  const valid = (value: unknown) =>
    v.safeParse(contract.output, {
      status: 'ok',
      projects: [{ id: 'p', number: 1, title: 'P', repositories: [], items: [value] }],
    }).success
  assert.equal(valid(item), true)
  assert.equal(valid({ ...item, closeReason: 'unknown' }), false)
  for (const closeReason of ['completed', 'duplicate', 'not_planned'] as const) {
    const closed = { ...item, closeReason }
    assert.equal(valid(closed), false)
    assert.equal(valid({ ...closed, graph: { ...item.graph!, open: false } }), true)
    assert.deepEqual(traceWork([closed, target], ['end'], 'upstream').paths, [])
    assert.deepEqual(
      traceWork([item, { ...target, closeReason }], ['source'], 'downstream').paths,
      [],
    )
    const parent = {
      ...closed,
      graph: {
        open: false,
        evidence: [],
        outgoing: [{ kind: 'sub-issue' as const, targetId: 'end' }],
      },
    }
    assert.equal(traceWork([parent, target], ['end'], 'parent').paths.length, 1)
  }
})

void test('Project list request permits graph only for one project and keeps summary and detail exclusive', () => {
  for (const selection of [
    {},
    { projectNumber: undefined },
    { summaryOnly: true },
    { projectNumber: 1 },
    { projectNumber: 1, graph: true },
  ]) {
    assert.equal(v.safeParse(contract.input, selection).success, true)
  }
  for (const selection of [
    [],
    { graph: true },
    { graph: false },
    { graph: undefined, projectNumber: 1 },
    { summaryOnly: false },
    { summaryOnly: true, projectNumber: 1 },
    { summaryOnly: true, graph: true },
    { projectNumber: 0 },
    { projectNumber: 1.5 },
    { projectNumber: '1' },
    { other: true },
  ]) {
    assert.equal(v.safeParse(contract.input, selection).success, false)
  }
})
