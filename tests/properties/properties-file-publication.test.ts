import { expect, test } from 'vitest'
import * as fc from 'fast-check'
import * as v from 'valibot'
import { publishFileRevision } from '../../src/contexts/operations/application/resource-write-file.command.ts'
import { writeFileContract } from '../../src/contexts/operations/contracts/resource-file-write-file.contract.ts'

test('an ambiguous upload survives later denials, cleanup failures and acknowledged retries of the same request', async () => {
  const outcomes = fc.constantFrom('reject', 'before', 'after', 'publish', 'cleanup-failed')
  await fc.assert(
    fc.asyncProperty(fc.array(outcomes, { maxLength: 24 }), async (history) => {
      const storage = new Set<string>()
      const retained = new Set<string>()
      const sequence = [...history, 'publish', 'publish']
      let receipt: string | undefined
      for (const [index, outcome] of sequence.entries()) {
        const path = 'attempt-' + index
        const prior = receipt
        const result = publishFileRevision(
          () => {
            storage.add(path)
            return Promise.resolve({ path, name: 'evidence', sha256: 'hash', size: 1 })
          },
          (file) => {
            if (outcome === 'before') return Promise.reject(new Error('lost'))
            if (outcome === 'reject' || outcome === 'cleanup-failed')
              return Promise.resolve(undefined)
            receipt ??= file.path
            if (outcome === 'after') return Promise.reject(new Error('lost'))
            return Promise.resolve({
              status: 'ok' as const,
              fileId: 'asset',
              version: 1,
              revisionId: 'edition',
              path: receipt,
            })
          },
          (object) => {
            if (outcome === 'cleanup-failed') return Promise.reject(new Error('cleanup'))
            return Promise.resolve(storage.delete(object))
          },
        )
        if (outcome === 'before' || outcome === 'after') {
          await expect(result).rejects.toThrow('lost')
          retained.add(path)
        } else if (outcome === 'cleanup-failed') {
          await expect(result).rejects.toThrow('cleanup')
          retained.add(path)
        } else if (outcome === 'reject') {
          expect(await result).toBeUndefined()
        } else {
          if (prior === undefined) retained.add(path)
          expect(await result).toMatchObject({ status: 'ok', path: prior ?? path })
        }
        expect(storage).toEqual(retained)
        if (receipt) expect(storage.has(receipt)).toBe(true)
      }
    }),
    { seed: 42, numRuns: 100 },
  )
})

test('multipart writes keep the legacy request and carry an optional validated subject for either action', () => {
  for (const action of ['create', 'revise']) {
    const data = new FormData()
    data.set('action', action)
    data.set('repositoryId', 'repo')
    data.set('requestId', 'request')
    data.set('title', 'evidence')
    data.set('fileId', 'a'.repeat(64))
    data.set('expectedVersion', '1')
    data.set('file', new File(['one'], 'a.txt'))
    expect(v.parse(writeFileContract.input, data)).not.toHaveProperty('expectedSubject')
    data.set('expectedSubject', 'viewer')
    expect(v.parse(writeFileContract.input, data)).toMatchObject({
      action,
      expectedSubject: 'viewer',
    })
    data.set('expectedSubject', '   ')
    expect(v.safeParse(writeFileContract.input, data).success).toBe(false)
  }
})
