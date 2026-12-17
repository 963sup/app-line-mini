import assert from 'node:assert/strict'
import test from 'node:test'
import {
  namespaceEntry,
  parseSlug,
  parseUsername,
  planNameChange,
  resolveName,
} from '../../src/core/resource/namespace.ts'
import type { Namespace } from '../../src/core/resource/namespace.ts'

const user = { kind: 'User', id: '1' } as const
const org = { kind: 'Organization', id: '1' } as const
const repo = { kind: 'Repository', id: '2' } as const
const repositories = { owner: org, collection: 'Repository' } as const

function key(name: string, scope: Namespace = 'platform') {
  const entry = namespaceEntry(scope, name)
  assert.ok(entry)
  return entry.key
}

void test('username and slug canonicalize ASCII without silently repairing unsafe input', () => {
  assert.equal(parseUsername('Ming-Wang9'), 'ming-wang9')
  assert.equal(parseUsername('7'), '7')
  assert.equal(parseUsername('a'.repeat(39)), 'a'.repeat(39))
  assert.equal(parseUsername('a'.repeat(40)), undefined)
  assert.equal(parseUsername('a_b'), undefined)
  assert.equal(parseSlug('My_API-2'), 'my_api-2')
  assert.equal(parseSlug('x'.repeat(100)), 'x'.repeat(100))
  assert.equal(parseSlug('x'.repeat(101)), undefined)
  for (const raw of [
    undefined,
    null,
    1,
    {},
    ['a'],
    '',
    ' a',
    'a\n',
    'K',
    '名字',
    '-a',
    'a-',
    'a--b',
    'a_-b',
    '.',
    '..',
    'a/b',
    'a\\b',
    '%2F',
    'a?b',
    'a#b',
    'https://example.org',
  ]) {
    assert.equal(parseUsername(raw), undefined)
    assert.equal(parseSlug(raw), undefined)
  }
})

void test('static platform names are unavailable only at root', () => {
  for (const name of [
    'API',
    'Dashboard',
    'SETTINGS',
    'orgs',
    'users',
    'rich-menu',
    'assets',
    'announcements',
    'calendar',
    'chat-import',
    'finance',
    'geolocation',
    'tasks',
    'templates',
    'tools',
  ]) {
    assert.equal(namespaceEntry('platform', name), undefined)
    assert.equal(parseSlug(name), name.toLowerCase())
  }
})

void test('one global key blocks a different account kind even with the same ID', () => {
  const name = key('Ming')
  assert.equal(name, key('ming'))
  const first = planNameChange('platform', user, null, 'MING', new Map([[name, null]]))
  assert.deepEqual(first, { status: 'bind', name: 'ming', key: name, target: user })
  const snapshot = new Map([[name, user]])
  assert.equal(planNameChange('platform', org, null, 'ming', snapshot).status, 'conflict')
  assert.equal(planNameChange('platform', user, 'ming', 'MING', snapshot).status, 'unchanged')
  assert.equal(planNameChange('platform', repo, null, 'ming', snapshot).status, 'invalid')
  assert.equal(planNameChange('platform', user, null, 'api', snapshot).status, 'invalid')
})

void test('unread keys, stale current bindings and missing source names fail closed', () => {
  const old = key('old')
  const next = key('next')
  assert.equal(planNameChange('platform', user, null, 'next', new Map()).status, 'inconsistent')
  assert.equal(
    planNameChange('platform', user, 'old', 'next', new Map([[old, user]])).status,
    'inconsistent',
  )
  assert.equal(
    planNameChange(
      'platform',
      user,
      'old',
      'next',
      new Map([
        [old, org],
        [next, null],
      ]),
    ).status,
    'inconsistent',
  )
  assert.equal(
    planNameChange('platform', user, null, 'old', new Map([[old, user]])).status,
    'inconsistent',
  )
})

void test('historical names stay with the same UID and resolve directly after repeated renames', () => {
  const bindings = new Map<string, typeof user | null>([[key('ming'), user]])
  let name = 'ming'
  for (const next of ['ming-wang', 'wang', 'ming']) {
    if (!bindings.has(key(next))) bindings.set(key(next), null)
    const plan = planNameChange('platform', user, name, next, bindings)
    assert.equal(plan.status, 'bind')
    assert.equal(plan.name, next)
    assert.equal(plan.key, key(next))
    bindings.set(plan.key, user)
    name = plan.name
    for (const previous of ['ming', 'ming-wang', 'wang', 'MING']) {
      if (!bindings.has(key(previous))) continue
      assert.deepEqual(resolveName('platform', previous, { target: user, name }, bindings), {
        status: previous === next ? 'current' : 'redirect',
        name: next,
      })
      assert.equal(planNameChange('platform', org, null, previous, bindings).status, 'conflict')
    }
  }
})

void test('incomplete, conflicting or unsafe resolutions never return a redirect', () => {
  const snapshot = new Map([[key('old'), user]])
  const current = { target: user, name: 'new' }
  assert.equal(resolveName('platform', 'old', undefined, snapshot), undefined)
  assert.equal(resolveName('platform', 'old', current, snapshot), undefined)
  assert.equal(
    resolveName(
      'platform',
      'old',
      current,
      new Map([
        [key('old'), org],
        [key('new'), org],
      ]),
    ),
    undefined,
  )
  snapshot.set(key('new'), user)
  for (const name of ['New', 'api', '//other', 'a/b', 'a?redirect=evil'])
    assert.equal(resolveName('platform', 'old', { target: user, name }, snapshot), undefined)
  assert.equal(resolveName('platform', 'unknown', current, snapshot), undefined)
})

void test('slug bindings isolate stable owner kind, owner ID and collection', () => {
  const old = key('web_app', repositories)
  const next = key('site', repositories)
  assert.equal(old, key('Web_App', repositories))
  assert.notEqual(old, key('web_app', { owner: user, collection: 'Repository' }))
  assert.notEqual(old, key('web_app', { owner: { ...org, id: '2' }, collection: 'Repository' }))
  assert.notEqual(old, key('web_app', { owner: org, collection: 'Team' }))
  assert.equal(planNameChange(repositories, user, null, 'site', new Map()).status, 'invalid')
  assert.equal(
    planNameChange(
      repositories,
      repo,
      'web_app',
      'site',
      new Map([
        [old, repo],
        [next, null],
      ]),
    ).status,
    'bind',
  )
  assert.deepEqual(
    resolveName(
      repositories,
      'web_app',
      { target: repo, name: 'site' },
      new Map([
        [old, repo],
        [next, repo],
      ]),
    ),
    { status: 'redirect', name: 'site' },
  )
})

void test('a lost race or inconsistent canonical key cannot redirect to another account', () => {
  const other = { kind: 'User', id: '2' } as const
  const bindings = new Map<string, typeof user | typeof other>([
    [key('old'), user],
    [key('new'), other],
  ])
  assert.equal(planNameChange('platform', user, 'old', 'new', bindings).status, 'conflict')
  assert.equal(resolveName('platform', 'old', { target: user, name: 'new' }, bindings), undefined)
  assert.equal(resolveName('platform', 'old', { target: other, name: 'new' }, bindings), undefined)
  assert.equal(
    resolveName('platform', 'old', { target: user, name: 'old' }, bindings)?.status,
    'current',
  )
})
