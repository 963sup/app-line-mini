import { existsSync, readdirSync, rmSync, statSync, statfsSync } from 'node:fs'
import { resolve } from 'node:path'

const reports = resolve('.data/oracle-reports')
if (process.argv.includes('--clean') && existsSync(reports)) {
  const runs = readdirSync(reports, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^run\.[\w-]+$/.test(entry.name))
    .map((entry) => resolve(reports, entry.name))
    .filter(
      (dir) =>
        existsSync(dir + '/summary.md') &&
        existsSync(dir + '/results.json') &&
        !existsSync(dir + '/KEEP'),
    )
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
  for (const dir of runs.slice(3)) {
    if (
      readdirSync(dir, { withFileTypes: true }).every(
        (e) =>
          e.isFile() &&
          [
            'results.json',
            'results.jsonl',
            'stream.log',
            'test-output.log',
            'state.json',
            'summary.md',
          ].includes(e.name),
      )
    )
      rmSync(dir, { recursive: true })
  }
}
const { bavail, bsize, blocks } = statfsSync('.')
console.log(
  Math.round((bavail * bsize) / 1048576),
  'MiB free,',
  Math.round((100 * bavail) / blocks) + '% available',
)
if (bavail * bsize < 1024 ** 3) process.exitCode = 1
