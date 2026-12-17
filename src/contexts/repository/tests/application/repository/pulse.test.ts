import assert from 'node:assert/strict'
import test from 'node:test'
import { readPulse } from '../../../application/queries/pulse/read-pulse.ts'
import type { IssueClosed } from '../../../domain/issue/issue.ts'

void test('Pulse applies one UTC window to participants, distinct Issues and all closure projections', async () => {
  const now = Date.UTC(2026, 1, 10, 12)
  const start = Date.UTC(2026, 1, 4)
  const access = { canRead: true, ownerId: 'u', organizationMember: false, owner: true }
  const close = (id: string, occurredAt: number, actorId: string): IssueClosed => ({
    type: 'issue.closed',
    id,
    occurredAt,
    actorId,
    version: 1,
    issueId: 'one',
    number: 1,
    repositoryId: 'r',
    reason: 'completed',
  })
  const result = await readPulse('u', 7, now, access, (from, until) => {
    assert.equal(from, start)
    assert.equal(until, now + 1)
    return Promise.resolve([
      close('before', start - 1, 'excluded'),
      close('first', start, 'first'),
      close('last', now, 'last'),
      close('after', now + 1, 'future'),
    ])
  })
  assert.equal(result.status, 'ok')
  assert.equal(result.pulse.activeIssues, 1)
  assert.equal(result.pulse.issues, 1)
  assert.equal(result.pulse.closures, 2)
  assert.deepEqual(
    result.pulse.recent.map((e) => e.id),
    ['last', 'first'],
  )
  assert.deepEqual(result.pulse.participants, ['first', 'last'])
  const denied = await readPulse('u', 7, now, { ...access, canRead: false }, () =>
    assert.fail('revoked'),
  )
  assert.deepEqual(denied, { status: 'not-found' })
})
