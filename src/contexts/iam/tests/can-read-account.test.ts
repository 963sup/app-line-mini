import assert from 'node:assert/strict'
import test from 'node:test'
import { canReadAccount } from '../domain/can-read-account.ts'

test('平台帳號僅供具名本人讀取', () => {
  assert.equal(canReadAccount('owner', 'owner'), true)
  assert.equal(canReadAccount('other', 'owner'), false)
  assert.equal(canReadAccount('', ''), false)
})
