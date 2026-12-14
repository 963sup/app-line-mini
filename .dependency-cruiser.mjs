import { existsSync } from 'node:fs'

// All rules govern authored modules; generated i18n, assets and SDK imports
// retain their source-level checks. Mocks are terminal resolution targets.
const modules = '^src/(?!app/i18n/generated/).+\\.[cm]?tsx?$'
const area = (name) => '^src/' + name + '/'
const framework = '^src/[^/]+\\.[cm]?tsx?$'
const path = (name) => (name === 'framework' ? framework : area(name))
const layers = {
  framework: ['framework', 'routes', 'app'],
  app: ['app', 'contexts', 'routes', 'infrastructure', 'shadcn'],
  routes: [
    'routes',
    'app',
    'bootstrap',
    'contexts',
    'core',
    'environments',
    'infrastructure',
    'shadcn',
  ],
  bootstrap: ['bootstrap', 'contexts', 'core', 'environments', 'infrastructure'],
  contexts: ['contexts', 'core'],
  infrastructure: ['infrastructure', 'core', 'contexts', 'environments'],
  core: ['core'],
  environments: ['environments'],
  shadcn: ['shadcn'],
}

// A path allowlist is a forbidden dependency to anything outside that list.
const deny = (name, from, to) => ({
  name,
  severity: 'error',
  from: typeof from === 'string' ? { path: from } : from,
  to: typeof to === 'string' ? { path: to } : to,
})
const restrict = (name, from, target, allowed) =>
  deny(name, from, { path: target, pathNot: allowed })
const transport = '^src/routes/(api|functions)/'
const page = '^src/(?:app/routes/|routes/__root\\.tsx$)'
const browser = '^(?:src/app/|src/routes/__root\\.tsx$)|\\.browser\\.[cm]?tsx?$'
const app = area('app')
const features = app + 'features/'
const layouts = app + 'layouts/'
const workflows = app + 'workflows/'
const composition = app + '(?:widgets|workflows)/'
const contexts = area('contexts')
const contracts = contexts + '[^/]+/contracts/'
const publicFeature = [features + '[^/]+/index\\.tsx?$', features + '[^/]+/[^/]+/index\\.ts$']
const publicLayout = layouts + '[a-z-]+/[a-z-]+-(?:layout|context|entry)\\.tsx?$'
const publicComposition = composition + '[a-z-]+/index\\.ts$'
const publicContext =
  contracts + '(?:index|client|application|persistence|activity|contract-document)\\.ts$'
const operation = contracts + 'operations/[\\w./-]+\\.ts$'
const rpc = '^src/routes/functions/.+\\.functions\\.ts$'
const tree = '^src/routeTree\\.gen\\.ts$'
const augmentation = '^src/(?:router\\.tsx|start\\.ts)$'

// Composition areas share one matrix instead of independent procedural checks.
const presentation = {
  layout: ['layouts', 'layouts|widgets|workflows|features|feedback|i18n'],
  page: ['pages', 'pages|layouts|widgets|workflows|features|feedback|i18n'],
  widget: ['widgets', 'widgets|workflows|features|feedback|i18n'],
  workflow: ['workflows', 'workflows|features|feedback|i18n'],
}
const browserIntegration =
  '^src/infrastructure/integrations/(?:firebase/client/|line/(?:index\\.ts$|mini-app/(?:initialize|session|sharing|messaging|url)\\.ts$|messaging/chat/chat-export\\.browser\\.ts$|messaging/rich-menu/(?:grid|artwork)\\.ts)|google-maps/(?:coordinates|interactive-map\\.browser)\\.ts)'
const cycle = { path: modules, circular: true }

export default {
  forbidden: [
    ...Object.entries(layers).map(([layer, allowed]) =>
      restrict('layer-direction-' + layer, path(layer), modules, allowed.map(path)),
    ),
    ...Object.entries(presentation).map(([name, [source, allowed]]) =>
      restrict(name + '-composition-only', app + source + '/', modules, [
        area('shadcn'),
        contexts,
        app + '(?:' + allowed + ')/',
      ]),
    ),
    deny('transport-no-presentation', transport, app),
    restrict('page-route-public-dependencies', page, modules, [
      app,
      area('shadcn'),
      contexts,
      page,
      rpc,
    ]),
    deny(
      'execution-bootstrap-entry-only',
      { pathNot: '^src/bootstrap/.+\\.server\\.ts$' },
      '^src/infrastructure/execution/',
    ),
    restrict(
      'execution-named-entry-only',
      '^src/bootstrap/.+\\.server\\.ts$',
      '^src/infrastructure/execution/',
      '^src/infrastructure/execution/poll\\.server\\.ts$',
    ),
    restrict('app-rpc-only', app, area('routes'), rpc),
    restrict('layout-public-entry', { pathNot: layouts }, layouts, publicLayout),
    restrict('layout-public-entry-cross-scope', layouts + '([^/]+)/', layouts, [
      layouts + '$1/',
      publicLayout,
    ]),
    restrict('feedback-ui-only', app + 'feedback/', modules, [area('shadcn'), app + 'i18n/']),
    restrict(
      'route-app-public-entry',
      page,
      app,
      app + '(routes|pages|layouts|styles|features|i18n)/',
    ),
    deny('app-no-page-route-import', { path: app, pathNot: app + 'routes/' }, app + 'routes/'),
    restrict(
      'feature-public-entry',
      { pathNot: app + '(features|workflows)/' },
      features,
      publicFeature,
    ),
    restrict('workflow-feature-public-entry', workflows, features, [
      ...publicFeature,
      features + '[^/]+/query-keys\\.ts$',
    ]),
    restrict('feature-no-cross-owner', features + '([^/]+)/', features, features + '$1/'),
    restrict('feature-no-composition-layer', features, app, app + '(features|feedback|i18n)/'),
    restrict('composition-public-entry', { pathNot: composition }, composition, publicComposition),
    restrict(
      'composition-public-entry-cross-scope',
      app + '(widgets|workflows)/([^/]+)/',
      composition,
      [app + '$1/$2/', publicComposition],
    ),
    restrict(
      'composition-index-own-capability',
      app + '(widgets|workflows)/([^/]+)/index\\.ts$',
      modules,
      [app + '$1/$2/', app + 'i18n/'],
    ),
    restrict(
      'app-browser-integration-only',
      app,
      '^src/infrastructure/.+\\.[cm]?tsx?$',
      browserIntegration,
    ),
    restrict(
      'transport-bootstrap-public-entry',
      transport,
      area('bootstrap'),
      '^src/bootstrap/(?:operations/|index\\.server\\.ts$)',
    ),
    restrict('external-context-public-entry', { pathNot: contexts }, contexts, [
      publicContext,
      operation,
    ]),
    deny(
      'operation-contract-consumers',
      { pathNot: [contexts, transport, browser, area('bootstrap')] },
      operation,
    ),
    restrict('context-cross-owner-public-entry', contexts + '([^/]+)/', contexts, [
      contexts + '$1/',
      contracts + 'index\\.ts$',
    ]),
    deny('app-transport-no-domain-barrel', '^src/(app|routes)/', contracts + 'index\\.ts$'),
    deny('browser-client-contract-only', browser, contracts + '(application|persistence)\\.ts$'),
    deny('adapter-no-application-entry', area('infrastructure'), contracts + 'application\\.ts$'),
    restrict(
      'context-domain-inner-only',
      contexts + '([^/]+)/domain/',
      contexts + '$1/',
      contexts + '$1/domain/',
    ),
    restrict(
      'context-application-inner-only',
      contexts + '([^/]+)/application/',
      contexts + '$1/',
      [
        contexts + '$1/(application|domain)/',
        contexts + '$1/contracts/(?:index|activity|contract-document)\\.ts$',
      ],
    ),
    // Only TanStack's generated type augmentations may complete a module cycle.
    deny('no-circular', { path: modules, pathNot: [tree, augmentation] }, cycle),
    deny('no-circular-generated-route', tree, { ...cycle, pathNot: augmentation }),
    deny('no-circular-framework', augmentation, { ...cycle, pathNot: tree }),
    deny('generated-route-augmentation-type-only', tree, {
      path: augmentation,
      dependencyTypesNot: ['type-only'],
    }),
  ],
  options: {
    includeOnly: [modules, '^mocks/'],
    doNotFollow: { path: 'node_modules|^mocks/|^src/app/i18n/generated/' },
    exclude: '(^|/)tests/|\\.test\\.[^.]+$',
    ...(existsSync('tsconfig.json')
      ? { tsConfig: { fileName: 'tsconfig.json' } }
      : existsSync('tsconfig.dependency-cruiser.json')
        ? { tsConfig: { fileName: 'tsconfig.dependency-cruiser.json' } }
        : {}),
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      conditionNames: ['import', 'module', 'browser', 'default'],
      extensions: ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.json'],
    },
  },
}
