import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, parse, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
// Put proposed sources in an overlay so imports from edited ports still resolve into the workspace.
export function checkComponentTypes(
  files: ReadonlyMap<string, string>,
  entries: string[],
  description: string,
) {
  if (!entries.length) return
  const overlay = mkdtempSync(join(tmpdir(), 'component-types-'))
  try {
    for (const [path, source] of files) {
      mkdirSync(dirname(join(overlay, path)), { recursive: true })
      writeFileSync(join(overlay, path), source)
    }
    const modules = fileURLToPath(new URL('../../../node_modules/', import.meta.url))
    const installed = resolve('node_modules')
    symlinkSync(
      existsSync(installed) ? installed : modules,
      join(overlay, 'node_modules'),
      'junction',
    )
    const tsconfig = resolve('tsconfig.json')
    writeFileSync(
      join(overlay, 'tsconfig.json'),
      JSON.stringify({
        ...(existsSync(tsconfig) && { extends: tsconfig }),
        compilerOptions: {
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          incremental: false,
          composite: false,
          module: 'ESNext',
          moduleResolution: 'Bundler',
          target: 'ES2022',
          allowImportingTsExtensions: true,
          jsx: 'react-jsx',
          rootDir: parse(process.cwd()).root,
          rootDirs: [overlay, process.cwd()],
        },
        files: entries,
        include: [],
        exclude: [],
      }),
    )
    const check = spawnSync(
      process.execPath,
      [join(modules, 'typescript/bin/tsc'), '-p', overlay],
      { encoding: 'utf8' },
    )
    if (check.error) throw check.error
    if (check.status !== 0) {
      console.error(description, check.stdout, check.stderr)
      throw check.signal ?? check.status
    }
  } finally {
    rmSync(overlay, { recursive: true, force: true })
  }
}
