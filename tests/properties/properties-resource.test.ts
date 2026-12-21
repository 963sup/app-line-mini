import { expect, test } from 'vitest'
import { matchesFileRevision } from '../../src/contexts/operations/domain/resource-information-asset.vo.ts'
import { proposeReservation } from '../../src/contexts/operations/domain/resource-physical-reservation.entity.ts'

const scope = { kind: 'Repository', id: 'r' } as const
const source = { repositoryId: 'r', fileId: 'a' }

test('a pin cannot obtain evidence from another file or scope, or from an unavailable source', () => {
  expect(matchesFileRevision('r', '1', source, { fileId: 'a' })).toBe(true)
  for (const current of [undefined, { ...source, fileId: 'b' }, { ...source, repositoryId: 's' }]) {
    expect(matchesFileRevision('r', '1', current, { fileId: 'a' })).toBe(false)
  }
  // Receipt detection must still find a same-repository key regardless of its original file.
  expect(matchesFileRevision('r', '1', source)).toBe(true)
  expect(matchesFileRevision('r', '1', source, { fileId: 'b' })).toBe(false)
})

const prior = { subject: 'u', requestId: 'k', workId: 'w', from: 3, until: 5 }
const equipment = {
  scope,
  id: 'e',
  available: { from: 0, until: 10 },
  reservations: [{ ...prior, id: 'first' }],
}
const request = { ...prior, scope, equipmentId: 'e' }

test('authorization precedes replay and a changed request cannot reuse an id', () => {
  expect(proposeReservation(equipment, request, false)).toEqual({ status: 'forbidden' })
  expect(proposeReservation(equipment, request, true)).toEqual({
    status: 'replay',
    reservationId: 'first',
  })
  expect(proposeReservation(equipment, { ...request, workId: 'other' }, true)).toEqual({
    status: 'conflict',
  })
})

test.each([
  [0, 2, 'proposed'],
  [0, 3, 'pending-policy'],
  [5, 6, 'pending-policy'],
  [4, 6, 'conflict'],
  [2, 7, 'conflict'],
  [6, 11, 'unavailable'],
  [6, 6, 'invalid'],
] as const)('equipment window %i to %i is %s', (from, until, status) => {
  expect(
    proposeReservation(equipment, { ...request, requestId: 'next', from, until }, true),
  ).toEqual({ status })
})
