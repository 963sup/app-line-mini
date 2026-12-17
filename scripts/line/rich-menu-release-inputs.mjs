import { execFileSync } from 'node:child_process'

// Only source-owned native menu and publishing inputs mark a release candidate.
// Shared dependency updates, UI copy and verification infrastructure must be checked
// but cannot independently authorize a production side effect.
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
])

// The workflow's path filter is an independent verification boundary. Shared packages may
// affect rendering through transitive dependencies, so never skip verification on a lock change.
export const richMenuVerificationPaths = Object.freeze([
  ...nativeReleasePaths,
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'messages/**',
  'project.inlang/**',
  'src/app/i18n/**',
  'src/app/features/rich-menu/**',
  'src/app/pages/rich-menu/rich-menu-page.tsx',
  'src/app/layouts/mini-app/**',
  'src/app/styles/**',
  'src/shadcn/**',
  'src/app/pages/rich-menu/rich-menu-route.tsx',
  'src/routes/__root.tsx',
  'src/routes/functions/rich-menu/**',
  'src/bootstrap/operations/rich-menu/**',
  'src/server.ts',
  'src/start.ts',
  'vite.config.ts',
  'tsconfig.json',
  'scripts/line/rich-menu-release-inputs.mjs',
  'tests/rich-menu-render/**',
  'tests/i18n.test.ts',
  'tests/rich-menu-publish.test.ts',
  'tests/contract/rich-menu-release-inputs.test.mjs',
  '.github/actions/install-chromium/action.yml',
  '.github/workflows/rich-menu.yml',
])

function isCommitSha(sha) {
  return typeof sha === 'string' && /^[a-f0-9]{40}$/.test(sha) && !/^0+$/.test(sha)
}

// A full checkout can still lack a previously published commit after a history rewrite.
// Only the CLI may fetch objects. Never substitute HEAD for a known baseline.
function ensureBaseline(sha) {
  const objectType = () =>
    execFileSync('git', ['cat-file', '--batch-check=%(objecttype)'], {
      input: sha + '\n',
      encoding: 'utf8',
    }).trim()
  let type = objectType()
  if (type === sha + ' missing') {
    execFileSync('git', ['fetch', '--no-tags', '--no-write-fetch-head', 'origin', sha], {
      stdio: ['ignore', 'ignore', 'inherit'],
    })
    type = objectType()
  }
  if (type !== 'commit') throw new Error('Rich Menu baseline is not a commit: ' + sha)
}

function changedPaths(before, after, paths, cwd) {
  if (![before, after].every(isCommitSha))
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
    ...paths.map((path) => ':(glob)' + path),
  ])
  return changes.length > 0
}

/** Compare the entire push, not only HEAD's last commit; unknown history fails closed. */
export function requiresRichMenuRelease(before, after, cwd = process.cwd()) {
  return changedPaths(before, after, nativeReleasePaths, cwd)
}

/** A skipped or failed release must not advance the publication baseline.
 * With no successful release in the bounded history, reconcile the desired state. */
export function planRichMenuRelease(before, after, published, cwd = process.cwd()) {
  const verificationChanged = changedPaths(before, after, richMenuVerificationPaths, cwd)
  const changed = !published || requiresRichMenuRelease(published, after, cwd)
  return { changed, verify: changed || verificationChanged }
}

if (import.meta.main) {
  const [, , before, after, published] = process.argv
  const baselines = published ? [before, published] : [before]
  if (![after, ...baselines].every(isCommitSha))
    throw new Error('Rich Menu release requires full commit SHAs')
  for (const sha of new Set(baselines)) ensureBaseline(sha)
  const plan = planRichMenuRelease(before, after, published)
  console.log('changed=' + plan.changed)
  console.log('verify=' + plan.verify)
}
