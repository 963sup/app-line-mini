import assert from 'node:assert/strict'
import { globSync, lstatSync } from 'node:fs'
import '../../mocks/firebase/require-emulators.ts'

export function globalSetup() {
  const tests = globSync(['src/**/*.test.{ts,mjs,js}', 'tests/**/*.test.{ts,mjs,js}'])
  assert.ok(
    tests.some((path) => lstatSync(path).isFile()),
    '找不到 Node 測試',
  )
}
