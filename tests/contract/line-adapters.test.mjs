import assert from 'node:assert/strict'
import test from 'node:test'
import { shareText } from '../../src/integrations/line/mini-app/capabilities.ts'

test('report sharing only when the picker confirms success', async () => {
  assert.equal(await shareText({ isApiAvailable: () => false }, '測試'), 'unavailable')
  const picker = result => ({
    isApiAvailable: () => true, shareTargetPicker: async () => result,
  })
  assert.equal(await shareText(picker(undefined), '測試'), 'unconfirmed')
  assert.equal(await shareText(picker({ status: 'success' }), '測試'), 'sent')
})
