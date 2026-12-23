import { loadGitHub } from '../operation/operation-openapi.tool.ts'
import { activeOwners, layerRoot, ownerOf } from '../operation/operation-context-path.tool.ts'

// Tool entry points, generated code and imported skill assets have fixed paths.
const reserved = new Set([
  'project.inlang/paraglide.config.ts',
  '.agents/skills/playwright-component-testing/templates/react/Button.story.tsx',
  '.agents/skills/playwright-component-testing/templates/react/button.spec.ts',
  '.agents/skills/playwright-component-testing/templates/vue/Button.story.ts',
  '.agents/skills/playwright-component-testing/templates/vue/button.spec.ts',
  'src/routeTree.gen.ts',
  'src/router.tsx',
  'src/server.ts',
  'src/start.ts',
  'src/interfaces/routes/__root.tsx',
  '.dependency-cruiser.mjs',
  'vitest.oracles.config.ts',
])
const word = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
const roles: Record<string, Array<string>> = {
  app: ['model', 'entry', 'layout', 'route', 'view', 'page'],
  core: ['core'],
  bootstrap: ['server'],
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
// File-based routing exposes literal directory names as wire identifiers.
// Require the full canonical path, including parameter names, for case-sensitive literals.
const officialRoutes = new Set(
  Object.keys(loadGitHub().paths).map((path) => path.replace(/\{(\w+)\}/g, '$$$1')),
)
const mixedLiterals = new Set(
  [...officialRoutes].flatMap((path) =>
    path
      .split('/')
      .filter((part) => !part.startsWith('$') && /[A-Z]/.test(part))
      .map((part) => part.toLowerCase()),
  ),
)
export function validModulePath(path: string) {
  if (reserved.has(path)) return true
  if (path.startsWith('src/contexts/')) {
    const adapter = /^(src\/contexts\/[a-z-]+)\/adapters\/(inbound|outbound)\/(.+)$/.exec(path)
    if (!adapter) return Boolean(ownerOf(path))
    const [, root, direction, local] = adapter
    if (!activeOwners.some((owner) => layerRoot(owner) === root)) return false
    const parts = local.split('/')
    const leaf = parts.pop()!
    if (!parts.length || !parts.every((part) => word.test(part))) return false
    const [group, owner] = parts
    if (group === 'functions' || leaf.endsWith('.http.server.ts')) {
      const suffix = group === 'functions' ? '.functions.ts' : '.http.server.ts'
      return (
        direction === 'inbound' &&
        (group === 'functions' || group === 'http') &&
        leaf.endsWith(suffix) &&
        word.test(leaf.slice(0, -suffix.length))
      )
    }
    if (group === 'persistence' && owner) {
      if (direction !== 'outbound' || !activeOwners.includes(owner) || layerRoot(owner) !== root)
        return false
      return validTechnicalPath('src/infrastructure/' + local)
    }
    if (['http', 'line', 'telegram'].includes(group) !== (direction === 'inbound')) return false
    const [stem, role, ext, ...extra] = leaf.split('.')
    return (
      extra.length === 0 &&
      ext === 'ts' &&
      ['adapter', 'server'].includes(role) &&
      stem.startsWith(group + '-') &&
      !stem.startsWith(group + '-' + group + '-') &&
      word.test(stem.slice(group.length + 1))
    )
  }
  if (
    path.startsWith('src/interfaces/routes/functions/') ||
    path.startsWith('src/interfaces/routes/api/handlers/')
  )
    return false
  if (
    path.startsWith('src/infrastructure/persistence/') &&
    activeOwners.includes(path.split('/')[3])
  )
    return false
  return validTechnicalPath(path)
}
function validTechnicalPath(path: string) {
  const parts = path.split('/')
  const leaf = parts.pop()!
  if (parts[0] === 'src' && parts[1] === 'interfaces') {
    if (parts[2] === 'webhooks') {
      const channel = parts[3]
      return (
        parts.length === 4 &&
        ['line', 'telegram'].includes(channel) &&
        (leaf === 'route.ts' ||
          (leaf.startsWith(channel + '-') &&
            leaf.endsWith('.server.ts') &&
            word.test(leaf.slice(0, -10))))
      )
    }
    if (!['app', 'shadcn', 'routes'].includes(parts[2])) return false
    parts.splice(1, 1)
  } else if (parts[0] === 'src' && ['app', 'routes', 'shadcn'].includes(parts[1])) return false
  const [root, area, group, scope] = parts
  const api = path.startsWith('src/interfaces/routes/api/')
  const canonical = api && officialRoutes.has('/' + parts.slice(3).join('/'))
  if (api && !canonical && parts.slice(3).some((part) => mixedLiterals.has(part.toLowerCase())))
    return false
  if (
    !parts.every(
      (dir) =>
        word.test(dir) ||
        (canonical && mixedLiterals.has(dir.toLowerCase())) ||
        (api && /^(?:\$[a-z]\w*|\{-\$[a-z]\w*\})$/.test(dir)),
    )
  )
    return false
  if (/^(?:vite|vitest|paraglide|playwright|oxlint|oxfmt|eslint)\.config\.(?:ts|mjs)$/.test(leaf))
    return ['', 'tests/properties', 'tooling/oracle-lint'].includes(parts.join('/'))
  const [stem, ...suffix] = leaf.split('.')
  const ext = suffix.pop()
  const role = suffix.join('.')
  if (!word.test(stem) || (!role && leaf.includes('..'))) return false
  if (path.startsWith('src/interfaces/shadcn/'))
    return (
      !role &&
      (ext === 'ts' || ext === 'tsx') &&
      ['components/ui', 'hooks', 'lib'].includes(parts.slice(2).join('/'))
    )
  if (path.startsWith('src/interfaces/routes/'))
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
