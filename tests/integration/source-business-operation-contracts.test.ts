import { test } from 'node:test'
import assert from 'node:assert/strict'
import { safeParse } from 'valibot'
import { contract as content } from '../../src/contexts/content/contracts/operations/announcement/announcement.contract.ts'
import { contract as finance } from '../../src/contexts/resource/contracts/operations/expense-claim/expense-claim.contract.ts'
import { contract as digest } from '../../src/contexts/content/contracts/operations/digest-subscription/digest-subscription.contract.ts'
import { contract as gists } from '../../src/contexts/account/contracts/operations/gists/gists.contract.ts'
import { contract as sponsors } from '../../src/contexts/account/contracts/operations/sponsors/sponsors.contract.ts'

const scope = { subject: 'user', ownerId: 'owner', repositoryId: 'repository', id: 'item' }

void test('digest subscription operations enforce consent and their own outcomes', () => {
  const policyId = '28dbfd75-46a2-4139-9f99-650f42ce59a1'
  const group = {
    subject: 'user',
    groupId: 'C' + '1'.repeat(32),
    destination: 'U' + '2'.repeat(32),
    resource: { kind: 'Repository', id: 'repo' },
    policyId,
    version: 0,
  }
  assert.equal(
    safeParse(digest.input, { ...group, action: 'subscribe', recipient: group.destination })
      .success,
    false,
  )
  assert.equal(safeParse(digest.input, { ...group, action: 'cancel' }).success, true)
  assert.equal(safeParse(digest.actions.read.output, { status: 'ok' }).success, false)
  assert.equal(
    safeParse(digest.actions.subscribe.output, { status: 'ok', state: 'cancelled', policyId })
      .success,
    false,
  )
  assert.equal(
    safeParse(digest.actions.cancel.output, { status: 'ok', state: 'cancelled', policyId }).success,
    true,
  )
})

void test('Gist reads require the visible collection and edits require a revision', () => {
  const id = '28dbfd75-46a2-4139-9f99-650f42ce59a1'
  assert.equal(safeParse(gists.actions.list.output, { status: 'ok', id }).success, false)
  assert.equal(safeParse(gists.actions.create.output, { status: 'ok', id }).success, true)
  assert.equal(
    safeParse(gists.actions.edit.input, {
      action: 'edit',
      id,
      subject: 'owner',
      title: 'Example',
      filename: 'example.txt',
      content: 'Body',
      public: false,
    }).success,
    false,
  )
  assert.equal(safeParse(gists.actions.delete.output, { status: 'conflict' }).success, true)
})

void test('sponsor transport resolves legacy bookmarks to the correct named intent', () => {
  const target = { subject: 'actor', accountId: 'sponsor' }
  for (const [saved, action] of [
    [true, 'bookmark'],
    [false, 'removeBookmark'],
  ] as const) {
    const current = safeParse(sponsors.input, { ...target, action })
    const legacy = safeParse(sponsors.input, { ...target, action: 'save', saved })
    assert.ok(current.success && legacy.success)
    assert.deepEqual(legacy.output, current.output)
    assert.deepEqual(legacy.output, { ...target, action })
  }
  assert.equal(safeParse(sponsors.input, { ...target, action: 'save' }).success, false)
  assert.equal(safeParse(sponsors.actions.list.output, { status: 'ok' }).success, false)
  assert.equal(safeParse(sponsors.actions.unpublish.input, { action: 'unpublish' }).success, false)
})

void test('announcement revision and expense review remain separate named intents', () => {
  assert.equal(
    safeParse(content.input, { ...scope, action: 'revise', title: 'A', body: 'B' }).success,
    false,
  )
  assert.equal(
    safeParse(content.input, {
      ...scope,
      action: 'revise',
      title: 'A',
      body: 'B',
      version: 1,
    }).success,
    true,
  )
  assert.equal(safeParse(finance.input, { ...scope, action: 'publish' }).success, false)
  assert.equal(safeParse(finance.input, { ...scope, action: 'approve', version: 1 }).success, true)
})

void test('personal expenses normalize legacy intents and require their own results', () => {
  const draft = {
    expectedSubject: 'user',
    id: 'draft',
    title: 'Receipt',
    amount: '2',
    currency: 'USD',
  }
  for (const [version, action] of [
    [undefined, 'createDraft'],
    [1, 'updateDraft'],
  ] as const) {
    const parsed = safeParse(finance.input, { ...draft, action: 'saveDraft', version })
    assert.ok(parsed.success)
    assert.equal(parsed.output.action, action)
    assert.equal(safeParse(finance.outputFor(parsed.output), { status: 'ok' }).success, false)
  }
  assert.equal(
    safeParse(finance.input, { ...draft, action: 'createDraft', version: 1 }).success,
    false,
  )
  assert.equal(safeParse(finance.input, { ...draft, action: 'updateDraft' }).success, false)
  const reviewed = safeParse(finance.input, {
    expectedSubject: 'reviewer',
    id: 'draft',
    version: 1,
    submitter: 'user',
    action: 'reviewPersonal',
    decision: 'reject',
  })
  assert.ok(reviewed.success)
  assert.equal(reviewed.output.action, 'rejectPersonal')
  assert.equal(safeParse(finance.actions.list.output, { status: 'ok', totals: [] }).success, false)
})
