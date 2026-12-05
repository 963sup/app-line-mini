import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { messagingApi } from '@line/bot-sdk'

// Check the same literal the generator emits against the installed SDK, including nested actions.
export function validateStaticMessage(message: messagingApi.Message) {
  const dir = mkdtempSync(join(tmpdir(), 'line-message-contract-'))
  try {
    const modules = fileURLToPath(new URL('../../node_modules/', import.meta.url))
    symlinkSync(modules, join(dir, 'node_modules'), 'junction')
    writeFileSync(join(dir, 'message.ts'), [
      "import type { messagingApi } from '@line/bot-sdk'",
      'export const message = ' + JSON.stringify(message, null, 2) + ' satisfies messagingApi.Message',
    ].join('\n'))
    const check = spawnSync(process.execPath, [join(modules, 'typescript/bin/tsc'), '--ignoreConfig',
      '--module', 'nodenext', '--strict', '--skipLibCheck', '--noEmit', 'message.ts'],
      { cwd: dir, encoding: 'utf8' })
    if (check.error) throw check.error
    if (check.status !== 0) {
      console.error('chat.message 不符合 LINE SDK 型別', check.stdout, check.stderr)
      throw check.signal ?? check.status
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
}
