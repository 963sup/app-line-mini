import assert from 'node:assert/strict'
import test from 'node:test'
import { createRepositoryForActor } from '../../../application/commands/repository/create-repository.ts'
import type { RepositoryCreationPort } from '../../../application/ports/out/repository/create-repository.ts'

void test('creation use case submits complete initial facts only after owner authorization', async () => {
  let reads = 0,
    writes = 0
  const facts = { id: 'repo', at: 100 }
  const port: RepositoryCreationPort = {
    owner: (subject, id) =>
      Promise.try(() => {
        reads++
        return subject === 'actor' && id === 'organization:o'
          ? { owner: { id, kind: 'Organization' }, version: 7 }
          : undefined
      }),
    create: (creation, subject, version, intent) =>
      Promise.try(() => {
        writes++
        assert.equal(subject, 'actor')
        assert.equal(version, 7)
        assert.equal(intent, 'intent')
        assert.deepEqual(creation.repository, {
          id: 'repo',
          name: 'Repo',
          owner: { id: 'organization:o', kind: 'Organization' },
        })
        assert.equal(creation.version.repositoryId, 'repo')
        assert.deepEqual(creation.version.commits, [])
        assert.deepEqual(creation.version.branches, [
          {
            repositoryId: 'repo',
            rootRepositoryId: 'repo',
            name: 'main',
            headCommitId: null,
            createdBy: 'actor',
            createdAt: 100,
          },
        ])
        return { id: 'repo', name: 'Repo' }
      }),
  }
  const input = { ownerId: 'organization:o', name: ' Repo ', requestId: 'intent' }
  assert.deepEqual(await createRepositoryForActor('actor', { ...input, name: ' ' }, port, facts), {
    status: 'invalid',
  })
  assert.equal(reads, 0)
  assert.deepEqual(await createRepositoryForActor('other', input, port, facts), {
    status: 'forbidden',
  })
  assert.equal(writes, 0)
  assert.deepEqual(await createRepositoryForActor('actor', input, port, facts), {
    status: 'ok',
    repository: { id: 'repo', name: 'Repo' },
  })
  assert.equal(writes, 1)
})
