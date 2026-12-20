import { expect, it } from 'vitest'
import { storedRepository } from '../../src/contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-main.server.ts'
import {
  matchesRepositoryCreation,
  matchesRepositoryMove,
  transferRepositoryOwnership,
} from '../../src/contexts/collaboration/domain/repository-governance.policy.ts'

const root = {
  ownerId: 'u',
  name: 'r',
  nameKey: 'r',
  archived: false,
  accessVersion: 0,
  governanceVersion: 0,
  ownerGeneration: 0,
}
const move = { sourceOwnerId: 'u', destinationOwnerId: 'v', expectedVersion: 0 }
it('requires explicit persisted counters even on a newly created repository', () => {
  expect(storedRepository(root)).toEqual(root)
  for (const key of ['ownerGeneration', 'governanceVersion', 'accessVersion']) {
    for (const value of [undefined, null, -1, 1.5, '0', Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => storedRepository({ ...root, [key]: value })).toThrow()
    }
  }
})
it('rejects incomplete grants rather than implying read access', () => {
  const grant = { id: 'org/team', incarnation: 'g1', role: 'read' }
  expect(storedRepository({ ...root, teamReads: [grant] }).teamReads).toEqual([grant])
  for (const patch of [
    { id: '' },
    { incarnation: '' },
    { incarnation: 1 },
    { role: undefined },
    { role: 'owner' },
  ]) {
    expect(() => storedRepository({ ...root, teamReads: [{ ...grant, ...patch }] })).toThrow()
  }
})
it('rejects creation and move receipts after ownership returns', () => {
  expect(matchesRepositoryCreation(root, 'u')).toBe(true)
  const moved = transferRepositoryOwnership(root, move)
  if (!moved) throw Error('first transfer failed')
  const current = { ...root, ...moved }
  const receipt = { ...move, destinationGeneration: 1 }
  expect(matchesRepositoryMove(current, move, receipt)).toBe(true)
  expect(
    matchesRepositoryMove({ ...root, ownerId: 'v' }, move, {
      ...receipt,
      destinationGeneration: 0,
    }),
  ).toBe(false)
  const returned = transferRepositoryOwnership(current, {
    sourceOwnerId: 'v',
    destinationOwnerId: 'u',
    expectedVersion: 1,
  })
  expect(returned?.ownerGeneration).toEqual(2)
  expect(matchesRepositoryCreation({ ...current, ...returned }, 'u')).toBe(false)
  expect(matchesRepositoryMove({ ...current, ...returned }, move, receipt)).toBe(false)
})
