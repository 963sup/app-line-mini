import assert from 'node:assert/strict'
import test from 'node:test'

// These fixtures exercise the design's abstract predicates. Production
// commands, adapters and authorization policies are verified separately.
void test('GRAPH-1: individually valid edges can conflict at commit time', () => {
  const proposed = [
    ['a', 'b'],
    ['b', 'a'],
  ]
  for (const order of [proposed, proposed.toReversed()]) {
    const parentByChild = new Map()
    const receipts = []
    for (const [parent, child] of order) {
      let ancestor = parent
      while (ancestor && ancestor !== child) ancestor = parentByChild.get(ancestor)
      const accepted = ancestor !== child && !parentByChild.has(child)
      if (accepted) parentByChild.set(child, parent)
      receipts.push(accepted)
    }
    assert.deepEqual(receipts, [true, false])
    assert.equal(parentByChild.size, 1)
  }
})

void test('REL-1: changing navigation and project membership preserves source ownership', () => {
  const sources = new Map([
    ['i1', 'ra'],
    ['i3', 'rb'],
  ])
  const navigation = new Set(['ra'])
  const items = new Set(['i1', 'i3'])

  navigation.delete('ra')
  assert.deepEqual([...items], ['i1', 'i3'])
  items.delete('i3')
  assert.equal(sources.get('i3'), 'rb')
  items.clear()
  assert.deepEqual(
    [...sources],
    [
      ['i1', 'ra'],
      ['i3', 'rb'],
    ],
  )
})

void test('AUTH-1/2: collection membership grants no source access', () => {
  const entries = [
    { id: 'i1', source: 'ra' },
    { id: 'i3', source: 'rb' },
  ]
  const grants = new Map([['ra', new Set(['direct', 'team'])]])
  const visible = (canReadProject) =>
    entries.filter((entry) => canReadProject && (grants.get(entry.source)?.size ?? 0) > 0)

  assert.deepEqual(visible(false), [])
  assert.deepEqual(
    visible(true).map((entry) => entry.id),
    ['i1'],
  )
  grants.get('ra').delete('team')
  assert.equal(visible(true).length, 1)
  grants.get('ra').delete('direct')
  assert.equal(visible(true).length, 0)
})

void test('ACCEPT-1: competing partial acceptances cannot exceed the limit', () => {
  const proposals = [
    { id: 'one', quantity: 3 },
    { id: 'two', quantity: 3 },
  ]
  for (const order of [proposals, proposals.toReversed()]) {
    let total = 6
    const accepted = new Set()
    for (const { id, quantity } of [...order, order[0]]) {
      if (accepted.has(id) || total + quantity > 10) continue
      total += quantity
      accepted.add(id)
    }
    assert.equal(total, 9)
    assert.deepEqual([...accepted], [order[0].id])
  }
})

void test('SCOPE-1/2: cross-repository acceptance depends on the named relation', () => {
  const source = { repository: 'ra', owner: 'a' }
  const targets = [
    { repository: 'ra', owner: 'a' },
    { repository: 'rb', owner: 'a' },
    { repository: 'rc', owner: 'b' },
  ]
  const rules = {
    evidence: [true, false, false],
    fulfillmentTrace: [true, false, false],
    blocking: [true, true, true],
    subIssue: [true, true, true],
    projectItem: [true, true, true],
    projectNavigation: [true, true, false],
  }
  for (const [relation, expected] of Object.entries(rules)) {
    const permittedScope = targets.map((target) => {
      if (relation === 'projectNavigation') return target.owner === source.owner
      if (relation === 'subIssue' || relation === 'projectItem' || relation === 'blocking')
        return true
      return target.repository === source.repository
    })
    assert.deepEqual(permittedScope, expected, relation)
  }
})
