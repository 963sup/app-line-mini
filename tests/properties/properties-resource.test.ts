import { expect, test } from 'vitest'
import {
  confirmedReference,
  pinReference,
} from '../../src/contexts/operations/domain/resource-information-reference.model.ts'
import { proposeReservation } from '../../src/contexts/operations/domain/resource-physical-reservation.model.ts'

const scope = { kind: 'Repository', id: 'r' } as const
const source = { source: 'Content', scope, assetId: 'a', revision: '1' } as const

test('a pin cannot carry access across revocation, replacement or scope changes', () => {
  expect(pinReference(source, 'w', 'review', false)).toBeUndefined()
  const pin = pinReference(source, 'w', 'review', true)
  expect(pin).toEqual({ ...source, workId: 'w', purpose: 'review' })
  if (!pin) throw new Error('expected a readable pin')
  expect(confirmedReference(pin, source)).toEqual(pin)
  for (const current of [
    undefined,
    { ...source, revision: '2' },
    { ...source, assetId: 'b' },
    { ...source, scope: { ...scope, id: 's' } },
  ]) {
    expect(confirmedReference(pin, current)).toBeUndefined()
  }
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
