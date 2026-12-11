import { execFileSync } from 'node:child_process'
import { isDeepStrictEqual } from 'node:util'

// GitHub paths are the coarse event filter. Git compares exactly the same native inputs,
// while package.json is compared by meaning instead of being treated as a release signal.
export const nativeReleasePaths = Object.freeze([
  'src/infrastructure/integrations/line/index.ts',
  'src/infrastructure/integrations/line/config/api-origin.server.ts',
  'src/environments/line.ts',
  'src/environments/required-env.server.ts',
  'src/environments/server.server.ts',
  'src/infrastructure/integrations/line/messaging/client.server.ts',
  'src/infrastructure/integrations/line/messaging/config.server.ts',
  'src/infrastructure/integrations/line/messaging/actions/rich-menu-switch.ts',
  'src/infrastructure/integrations/line/messaging/rich-menu/**/*.ts',
  'src/infrastructure/integrations/line/messaging/rich-menu/**/*.json',
  'src/infrastructure/integrations/line/mini-app/url.ts',
  'scripts/line/rich-menu.ts',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
])

/** Exclude verification-only commands; preserve dependency, runtime and publishing semantics. */
export function releaseManifest(manifest) {
  const { scripts = {}, ...fields } = manifest
  return {
    ...fields,
    scripts: Object.fromEntries(
      Object.entries(scripts).filter(
        ([name]) => !/^(?:(?:test|check|verify|format)(?::|$)|lint$)/.test(name),
      ),
    ),
  }
}

/** Compare the entire push, not only HEAD's last commit; unknown history fails closed. */
export function requiresRichMenuRelease(before, after, cwd = process.cwd()) {
  if (
    ![before, after].every(
      (sha) => typeof sha === 'string' && /^[a-f0-9]{40}$/.test(sha) && !/^0+$/.test(sha),
    )
  )
    throw new Error('Rich Menu release requires full before/after commit SHAs')
  const git = (args) => execFileSync('git', args, { cwd, encoding: 'utf8' })
  const changes = git([
    'diff',
    '--no-ext-diff',
    '--no-renames',
    '--name-only',
    '-z',
    before,
    after,
    '--',
    ...nativeReleasePaths.map((path) => ':(glob)' + path),
  ])
  if (changes.length) return true
  const manifest = (sha) => JSON.parse(git(['show', sha + ':package.json']))
  return !isDeepStrictEqual(releaseManifest(manifest(before)), releaseManifest(manifest(after)))
}

if (import.meta.main) {
  const changed = requiresRichMenuRelease(process.argv[2], process.argv[3])
  console.log('changed=' + changed)
}
