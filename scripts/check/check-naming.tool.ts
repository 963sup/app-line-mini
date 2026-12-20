import { ownerOf } from '../operation/operation-context-path.tool.ts'

// Tool entry points, generated code and imported skill assets have fixed paths.
const reserved = new Set([
  'project.inlang/paraglide.config.ts',
  '.agents/skills/playwright-skill/lib/helpers.js',
  '.agents/skills/playwright-skill/run.js',
  'src/routeTree.gen.ts',
  'src/router.tsx',
  'src/server.ts',
  'src/start.ts',
  'src/routes/__root.tsx',
  '.dependency-cruiser.mjs',
  'vitest.oracles.config.ts',
])
const word = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
const roles: Record<string, Array<string>> = {
  app: ['model', 'entry', 'layout', 'route', 'view', 'page'],
  core: ['core'],
  bootstrap: ['server'],
  adapters: ['server', 'adapter'],
  environments: ['browser', 'server', 'config'],
  infrastructure: [
    'protocol',
    'browser',
    'server',
    'adapter',
    'test',
    'request',
    'request.server',
    'response',
    'schema',
    'usage',
    'types',
  ],
  scripts: ['tool'],
  mocks: ['mock', 'd'],
}
export function validModulePath(path: string) {
  if (reserved.has(path)) return true
  if (path.startsWith('src/contexts/')) return Boolean(ownerOf(path))
  const parts = path.split('/')
  const leaf = parts.pop()!
  const [root, area, group, scope] = parts
  if (
    !parts.every(
      (dir) =>
        word.test(dir) ||
        (path.startsWith('src/routes/api/') && /^(?:\$[a-z]\w*|\{-\$[a-z]\w*\})$/.test(dir)),
    )
  )
    return false
  if (/^(?:vite|vitest|paraglide|playwright|oxlint|oxfmt|eslint)\.config\.(?:ts|mjs)$/.test(leaf))
    return ['', 'tests/properties', 'tooling/oracle-lint'].includes(parts.join('/'))
  const [stem, ...suffix] = leaf.split('.')
  const ext = suffix.pop()
  const role = suffix.join('.')
  if (!word.test(stem) || (!role && leaf.includes('..'))) return false
  if (path.startsWith('src/shadcn/'))
    return (
      !role &&
      (ext === 'ts' || ext === 'tsx') &&
      ['components/ui', 'hooks', 'lib'].includes(parts.slice(2).join('/'))
    )
  if (path.startsWith('src/routes/'))
    return (
      ext === 'ts' &&
      (group === 'functions'
        ? role === 'functions'
        : group === 'api' &&
          (scope === 'handlers'
            ? role === 'http.server'
            : !role && ['route', 'index'].includes(stem)))
    )
  if (root === 'tests' && path === 'tests/rich-menu-native.test.ts') return true
  const layer = root === 'src' ? area : root
  let owner = area
  if (root === 'src') {
    if (area === 'app' || area === 'bootstrap')
      owner = parts.length > 3 ? scope : area === 'app' ? group : area
    if (area === 'adapters') owner = scope
    if (area === 'core') owner = group
    if (area === 'infrastructure')
      owner = ['integrations', 'persistence', 'messaging'].includes(group) ? scope : group
    if (area === 'environments') owner = 'environment'
  }
  if (root === 'tests' && (area === 'oracles' || area === 'contracts')) owner = group
  if (
    !owner ||
    !stem.startsWith(owner + '-') ||
    stem.startsWith(owner + '-' + owner + '-') ||
    !word.test(stem.slice(owner.length + 1))
  )
    return false
  if (root === 'tests')
    return (
      ext === 'ts' &&
      (area === 'oracles'
        ? role === 'oracle.test'
        : area === 'e2e'
          ? ['fixture', 'spec'].includes(role)
          : ['properties', 'contracts'].includes(area) && role === 'test')
    )
  if (!Object.hasOwn(roles, layer) || !roles[layer].includes(role)) return false
  if (layer === 'app') return ext === (['model', 'entry'].includes(role) ? 'ts' : 'tsx')
  return (
    ext === 'ts' ||
    (root === 'mocks' && role === 'mock' && ext === 'tsx') ||
    (root === 'scripts' && ext === 'mjs')
  )
}
