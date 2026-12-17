import assert from 'node:assert/strict'
import test from 'node:test'
import { proposeReservation } from '../../domain/physical/reservation.ts'

const scope = { kind: 'Organization', id: 'o' } as const
const intent = {
  scope,
  equipmentId: 'tool',
  subject: 'u',
  workId: 'repair',
  requestId: 'r',
  from: 10,
  until: 20,
}
const equipment = {
  scope,
  id: 'tool',
  available: { from: 0, until: 40 },
  reservations: [{ ...intent, id: 'accepted' }],
}

void test('設備預約重送先驗資格，同鍵異意圖衝突', () => {
  assert.deepEqual(proposeReservation(equipment, intent, true), {
    status: 'replay',
    reservationId: 'accepted',
  })
  assert.equal(proposeReservation(equipment, intent, false).status, 'forbidden')
  assert.equal(
    proposeReservation(equipment, { ...intent, scope: { ...scope, id: 'other' } }, true).status,
    'forbidden',
  )
  assert.equal(
    proposeReservation(equipment, { ...intent, workId: 'other' }, true).status,
    'conflict',
  )
})
void test('排他設備只提出候選，不更動來源承諾', () => {
  const propose = (from: number, until: number) =>
    proposeReservation(equipment, { ...intent, requestId: 'new', from, until }, true).status
  assert.equal(propose(1, 30), 'conflict')
  assert.equal(propose(20, 30), 'pending-policy')
  assert.equal(propose(21, 30), 'proposed')
  assert.equal(propose(21, 41), 'unavailable')
  assert.equal(propose(21, 21), 'invalid')
  assert.equal(equipment.reservations.length, 1)
})
