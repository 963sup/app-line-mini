import { expect, it, vi } from 'vitest'
import { transactionScopeBrand } from '../../src/core/transaction/transaction-scope.core.ts'
import { operateKnowledgeEntry } from '../../src/contexts/operations/application/resource-manage-knowledge-entry.command.ts'
import { knowledgeEntryContract } from '../../src/contexts/operations/contracts/resource-knowledge-entry-knowledge-entry.contract.ts'
import { contractJsonEndpoint } from '../../src/infrastructure/http/response/http-json-endpoint.server.ts'

const target = { ownerId: 'owner', repositoryId: 'repo', id: 'entry' }
const evidence = { fileId: 'file', revisionId: 'rev1' }
const content = { id: target.id, title: 'Title', claim: 'Claim', evidence }
const verified = { ...content, state: 'verified', version: 2, verifiedBy: 'verifier' } as const
const repository = {
  ownerId: target.ownerId,
  ownerGeneration: 5,
  archived: false,
  ownerAccess: { canManage: true },
}

it('rechecks source authority, generation and the pinned evidence on each publication attempt', async () => {
  const command = { ...target, action: 'publish', version: 2 } as const
  const first = { [transactionScopeBrand]: true } as const
  const retry = { [transactionScopeBrand]: true } as const
  for (const [change, status] of [
    ['revoked', 'not-found'],
    ['demoted', 'forbidden'],
    ['returned', 'not-found'],
    ['evidence expired', 'invalid'],
    ['unchanged', 'ok'],
  ] as const) {
    const staged = vi.fn()
    const committed = vi.fn()
    const published = { ...verified, state: 'published', version: 3, publishedBy: 'publisher' }
    const result = await operateKnowledgeEntry('publisher', command, {
      unitOfWork: {
        run: async (work) => {
          await work(first)
          return work(retry)
        },
      },
      repository: (scope, repositoryId, subject) => {
        expect([repositoryId, subject]).toEqual(['repo', 'publisher'])
        if (scope === first) return Promise.resolve(repository)
        expect(scope).toBe(retry)
        if (change === 'revoked') return Promise.resolve(undefined)
        return Promise.resolve({
          ...repository,
          ownerGeneration: change === 'returned' ? 7 : 5,
          ownerAccess: { canManage: change !== 'demoted' },
        })
      },
      store: (scope, key, generation) => {
        expect(key).toEqual(command)
        expect(generation).toBe(scope === retry && change === 'returned' ? 7 : 5)
        return {
          read: () => Promise.resolve(generation === 5 ? verified : null),
          save: scope === first ? staged : committed,
        }
      },
      evidenceExists: (scope, repositoryId, pin) => {
        expect([repositoryId, pin]).toEqual(['repo', evidence])
        return Promise.resolve(scope === first || change !== 'evidence expired')
      },
    })
    expect(staged).toHaveBeenCalledExactlyOnceWith(published)
    expect(result).toEqual(status === 'ok' ? { status, record: published } : { status })
    if (status === 'ok') expect(committed).toHaveBeenCalledExactlyOnceWith(published)
    else expect(committed).not.toHaveBeenCalled()
  }
})

it('discloses only the public knowledge fields and stops disclosing a published claim when its fixed evidence expires', async () => {
  const record = { ...content, state: 'published', version: 3 } as const
  const row = {
    ...target,
    ...record,
    ownerGeneration: 5,
    verifiedBy: 'verifier',
    publishedBy: 'publisher',
  }
  const save = vi.fn()
  for (const live of [true, false]) {
    const request = new Request('https://example.test/api/knowledge/entries', {
      method: 'POST',
      body: JSON.stringify({ ...target, action: 'read' }),
    })
    const response = await contractJsonEndpoint(request, knowledgeEntryContract, (command) =>
      operateKnowledgeEntry('reader', command, {
        unitOfWork: { run: (work) => work({ [transactionScopeBrand]: true }) },
        repository: () => Promise.resolve({ ...repository, ownerAccess: { canManage: false } }),
        store: () => ({ read: () => Promise.resolve(row), save }),
        evidenceExists: () => Promise.resolve(live),
      }),
    )
    expect(response.status).toBe(live ? 200 : 404)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toEqual(live ? { status: 'ok', record } : { status: 'not-found' })
  }
  expect(save).not.toHaveBeenCalled()
})
