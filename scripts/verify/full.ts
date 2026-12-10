import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { performance } from 'node:perf_hooks'

const browserShards = process.env.VERIFY_BROWSER_SHARDS ?? '1'
if (browserShards !== '1' && browserShards !== '2')
  throw new Error('VERIFY_BROWSER_SHARDS 必須是 1 或 2')

// Run cheap checks before starting services. Build can regenerate routes consumed by typecheck.
// Browser and Firebase suites need separate Emulator state to keep their fixtures isolated.
const stages = [
  ['lint'],
  ['format:check'],
  ['check:api-docs'],
  ['check:architecture'],
  ['test'],
  ['build'],
  ['typecheck'],
  ['check:bundle'],
  ['check:build-smoke'],
  ['test:integration'],
  browserShards === '2' ? ['verify:browser'] : ['test:e2e'],
  ['verify:firebase'],
  ['exec', 'playwright', 'test', '--config', 'tests/rich-menu-render/playwright.config.ts'],
]

const started = performance.now()
for (const args of stages) {
  const label = args.join(' ')
  const stageStarted = performance.now()
  console.log(`\n▶ ${label}`)
  const child = spawn('pnpm', args, { stdio: 'inherit' })
  const [code, signal] = await once(child, 'close')
  const seconds = ((performance.now() - stageStarted) / 1000).toFixed(1)
  console.log(`${code === 0 ? '✓' : '✗'} ${label} · ${seconds} s`)
  if (code !== 0) {
    if (signal) console.error(`${label} 因 ${signal} 結束`)
    process.exitCode = code ?? 1
    break
  }
}
console.log(`verify · ${((performance.now() - started) / 1000).toFixed(1)} s`)
