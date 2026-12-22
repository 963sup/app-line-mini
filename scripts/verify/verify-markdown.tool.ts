import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// Compare and write the same bytes as the repository Markdown formatter.
export function formatMarkdown(path: string, input: string) {
  const cli = fileURLToPath(new URL('bin/oxfmt', import.meta.resolve('oxfmt/package.json')))
  return execFileSync(process.execPath, [cli, '--stdin-filepath', path], {
    input,
    encoding: 'utf8',
  })
}
