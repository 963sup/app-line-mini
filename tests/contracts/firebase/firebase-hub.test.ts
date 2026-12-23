import { test } from 'node:test'
import assert from 'node:assert/strict'

await test('registers auth, firestore and storage on the isolated hub', async () => {
  const hub = process.env.FIREBASE_EMULATOR_HUB
  assert.ok(hub, '請透過 pnpm check:env:firebase 啟動 Emulator Hub')
  const response = await fetch(`http://${hub}/emulators`, { signal: AbortSignal.timeout(5000) })
  assert.ok(response.ok, `Emulator Hub 回應 HTTP ${response.status}`)
  const emulators: unknown = await response.json()
  assert.ok(emulators && typeof emulators === 'object', 'Emulator Hub 回應格式錯誤')
  const services = emulators as Record<string, unknown>
  for (const name of ['auth', 'firestore', 'storage']) {
    assert.ok(services[name], `Emulator Hub 缺少 ${name}`)
  }
  console.log('Emulator Hub 已登錄 Auth、Firestore、Storage')
})
