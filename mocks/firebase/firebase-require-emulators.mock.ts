import assert from 'node:assert/strict'
import { isLoopbackEmulator } from '../../src/infrastructure/integrations/firebase/emulators/firebase-address.protocol.ts'

for (const name of [
  'FIREBASE_AUTH_EMULATOR_HOST',
  'FIRESTORE_EMULATOR_HOST',
  'FIREBASE_STORAGE_EMULATOR_HOST',
]) {
  assert.ok(
    isLoopbackEmulator(process.env[name]),
    name + ' 需要本機 Emulator，請使用 pnpm firebase:exec',
  )
}
