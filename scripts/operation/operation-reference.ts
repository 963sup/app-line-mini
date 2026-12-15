import { generateReferenceDocs } from '@tanstack/typedoc-config'
import { access, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// The preset clears its output directory. Checks must leave local reference pages intact.
const scratch = process.argv.includes('--check')
  ? await mkdtemp(join(tmpdir(), 'operation-docs-'))
  : undefined
const outputDir = scratch ? join(scratch, 'reference') : '.data/docs/operation'
try {
  await generateReferenceDocs({
    gitBranch: 'work',
    packages: [
      {
        name: 'operation',
        entryPoints: ['src/core/operation/contract.ts'],
        tsconfig: 'scripts/operation/tsconfig.typedoc.json',
        outputDir,
      },
    ],
  })
  // TypeDoc can report conversion errors without rejecting the generation promise.
  await access(join(outputDir, 'index.md'))
} finally {
  if (scratch) await rm(scratch, { recursive: true, force: true })
}
