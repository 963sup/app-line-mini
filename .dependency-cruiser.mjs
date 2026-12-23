import { activeOwners } from './scripts/operation/operation-context-path.tool.ts'
import { validModulePath } from './scripts/check/check-naming.tool.ts'
import { existsSync, globSync } from 'node:fs'

// Check unreferenced files too. The resolved dependency graph alone cannot reject an empty barrel.
for (const layer of ['app', 'routes', 'shadcn', 'webhooks']) {
  if (existsSync('src/' + layer)) throw new Error('Place ' + layer + ' under src/interfaces')
}
if (existsSync('src/adapters')) throw new Error('Place adapters under the owning Context')
const barrels = globSync('src/infrastructure/**/{index,index.server,index.browser}.ts')
if (barrels.length)
  throw new Error('Import named infrastructure modules directly: ' + barrels.join(', '))

// All rules govern authored modules; generated i18n, assets and SDK imports
// retain their source-level checks. Mocks are terminal resolution targets.
const modules = '^src/(?!interfaces/app/i18n/generated/).+\\.[cm]?tsx?$'
const area = (name) =>
  '^src/' +
  (['app', 'routes', 'shadcn', 'webhooks'].includes(name) ? 'interfaces/' : '') +
  name +
  '/'
const framework = '^src/[^/]+\\.[cm]?tsx?$'
const path = (name) => (name === 'framework' ? framework : area(name))
const layers = {
  framework: ['framework', 'routes', 'app', 'webhooks'],
  webhooks: ['bootstrap', 'contexts', 'core'],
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
  bootstrap: ['bootstrap', 'webhooks', 'contexts', 'core', 'environments', 'infrastructure'],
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
const localAdapter = '^src/contexts/[a-z-]+/adapters/'
const driving = localAdapter + 'inbound/'
const driven = localAdapter + 'outbound/'
const storageAdapter = driven + 'persistence/[^/]+/'
const transport =
  '^src/(?:interfaces/routes/api/|interfaces/webhooks/[^/]+/route\\.ts$|contexts/[a-z-]+/adapters/inbound/(?:functions/|http/.+\\.http\\.server\\.ts$))'
const contextCore = '^src/contexts/[a-z-]+/(?!adapters/)'
const rootRoute = '^src/interfaces/routes/__root\\.tsx$'
const browser =
  '^(?:src/interfaces/app/|src/interfaces/routes/__root\\.tsx$)|\\.browser\\.[cm]?tsx?$'
const app = area('app')
const features = app + 'features/'
const layouts = app + 'layouts/'
const workflows = app + 'workflows/'
const composition = app + '(?:widgets|workflows)/'
const contexts = area('contexts')
const owners = activeOwners
const ownerPattern = '(?:' + owners.join('|') + ')'
const browserStorage = driven + 'persistence/' + ownerPattern + '/firestore/[^/]+\\.browser\\.ts$'
for (const file of globSync('src/contexts/**/*.{ts,tsx,mts,cts}')) {
  if (!validModulePath(file)) throw new Error('Invalid context module, nesting or role: ' + file)
}
const layerPath = contexts + '[a-z-]+/'
const openai = area('infrastructure/integrations/openai')
const infra = area('infrastructure')
const providers = infra + 'integrations/'
const admin = providers + 'firebase-admin/'
const exact = (file) => '^' + file.replaceAll('.', '\\.') + '$'

const contracts = layerPath + 'contracts/' + ownerPattern + '-'
const publicFeature = [
  features + '[^/]+/[^/]+\\.entry\\.tsx?$',
  features + '[^/]+/[^/]+/[^/]+\\.entry\\.ts$',
]
const publicLayout = [
  layouts + '[a-z-]+/[a-z-]+-(?:[a-z-]+\\.layout|context\\.model|entry\\.view)\\.tsx?$',
  layouts +
    '(?:mini-app/mini-app-resource-navigation\\.view\\.tsx|repository/repository-(?:insight-labels|insight-sections|issue-labels)\\.model\\.ts)$',
]
const publicComposition = composition + '[a-z-]+/[^/]+\\.entry\\.ts$'
const publicContext = contracts + '(?:public|client|application|persistence)\\.api\\.ts$'
const useCases =
  layerPath +
  '(?:application/(?!.*\\.(?:in|out)-port\\.ts$)|contracts/' +
  ownerPattern +
  '-application\\.api\\.ts$)'
const operation = contracts + '[a-z0-9-]+\\.(?:contract|schema)\\.ts$'
const rpc = driving + 'functions/.+\\.functions\\.ts$'
const tree = '^src/routeTree\\.gen\\.ts$'
const augmentation = '^src/(?:router\\.tsx|start\\.ts)$'

// Composition areas share one matrix instead of independent procedural checks.
const presentation = {
  layout: ['layouts', 'layouts|widgets|workflows|features|feedback|i18n'],
  page: ['pages', 'pages|layouts|widgets|workflows|features|feedback|i18n'],
  widget: ['widgets', 'widgets|workflows|features|feedback|i18n'],
  workflow: ['workflows', 'workflows|features|feedback|i18n|query'],
}
const browserIntegration =
  '^src/infrastructure/http/request/http-json-client\\.browser\\.ts$|^src/infrastructure/integrations/(?:firebase/client/|line/(?:mini-app/line-(?:initialize|session|sharing|messaging|url)\\.protocol\\.ts$|messaging/chat/line-chat-export\\.browser\\.ts$)|google-maps/google-maps-(?:coordinates\\.protocol|interactive-map\\.browser)\\.ts)'
const cycle = { path: modules, circular: true }

export default {
  forbidden: [
    deny(
      'version-wire-no-query-internals',
      '^src/contexts/collaboration/contracts/repository-version.*\\.(?:schema|contract)\\.ts$',
      '^src/contexts/collaboration/(?:ports/|domain/repository-version-control-(?:line-changes|order)\\.)',
    ),
    restrict('rest-route-inbound-only', area('routes') + 'api/', modules, driving + 'http/'),
    deny('rest-no-rpc-dispatch', driving + 'http/', driving + 'functions/'),
    deny('rpc-no-http-dispatch', driving + 'functions/', driving + 'http/'),
    deny('app-no-http-adapter', app, driving + 'http/'),
    deny('rest-no-storage', driving + 'http/', infra + '(?:integrations|persistence|execution)/'),
    deny(
      'rest-contract-no-transport',
      operation,
      area('interfaces') + '|' + infra + '|' + localAdapter + '|' + area('bootstrap'),
    ),

    restrict('openai-public-entry-only', { path: modules, pathNot: openai }, openai, [
      openai +
        '(?:responses/openai-responses|audio/openai-transcription|embeddings/openai-embeddings|files/openai-documents)\\.server\\.ts$',
    ]),
    deny('openai-no-contexts', openai, contexts),
    ...Object.entries(layers).map(([layer, allowed]) =>
      restrict(
        'layer-direction-' + layer,
        layer === 'contexts' ? contextCore : path(layer),
        modules,
        allowed.map(path),
      ),
    ),
    ...['line', 'telegram'].map((channel) => {
      const operationGroup = channel === 'line' ? 'line-messaging' : channel
      return restrict(
        'webhook-routing-' + channel,
        area('webhooks') + channel + '/route\\.ts$',
        modules,
        exact(
          'src/bootstrap/operations/' + operationGroup + '/' + operationGroup + '-public.server.ts',
        ),
      )
    }),
    deny('bootstrap-no-webhook-route', area('bootstrap'), area('webhooks') + '[^/]+/route\\.ts$'),
    restrict('webhook-receiver', area('webhooks') + '([^/]+)/.+\\.server\\.ts$', modules, [
      area('core'),
      driving + '$1/',
    ]),
    deny('context-core-no-adapters', contextCore, localAdapter),
    restrict(
      'adapter-own-subdomain',
      contexts + '([a-z-]+)/adapters/',
      localAdapter,
      contexts + '$1/adapters/',
    ),
    // Persistence paths name their registered business owner, unlike HTTP/RPC address groups.
    restrict(
      'persistence-adapter-own-context',
      driven + 'persistence/(' + ownerPattern + ')/',
      storageAdapter,
      driven + 'persistence/$1/',
    ),
    deny('local-in-no-out', driving, driven),
    deny('local-out-no-in', driven, driving),
    deny('local-adapter-no-use-case', localAdapter, useCases),
    deny('local-adapter-no-domain', localAdapter, layerPath + '(?:domain|ports)/'),
    deny('local-in-no-persistence', driving, infra + 'persistence/'),
    deny('local-in-no-admin', driving, admin),
    deny('local-in-no-storage', driving, contracts + 'persistence\\.api\\.ts$'),
    restrict('local-transport-dependencies', transport, modules, [
      area('routes'),
      driving,
      operation,
      contracts + 'client\\.api\\.ts$',
      area('bootstrap'),
      area('core'),
      infra,
      area('environments'),
    ]),
    restrict(
      'local-adapter-dependencies',
      { path: localAdapter, pathNot: [transport, storageAdapter] },
      modules,
      [localAdapter, publicContext, operation, area('core')],
    ),
    restrict('local-storage-dependencies', storageAdapter, modules, [
      storageAdapter,
      publicContext,
      area('core'),
      infra,
      area('environments'),
    ]),
    deny('local-storage-no-delivery', storageAdapter, infra + 'messaging/'),
    deny(
      'server-storage-no-other-provider',
      { path: storageAdapter, pathNot: browserStorage },
      providers + '(?!firebase-admin/firestore/)',
    ),
    restrict('browser-storage-dependencies', browserStorage, modules, [
      browserStorage,
      operation,
      providers + 'firebase/client/firestore/',
    ]),
    deny(
      'browser-storage-feature-callers-only',
      { path: modules, pathNot: [features, browserStorage] },
      browserStorage,
    ),
    restrict(
      'local-adapter-callers',
      { pathNot: [localAdapter, area('bootstrap'), area('routes'), area('webhooks'), features] },
      localAdapter,
      rpc,
    ),
    restrict('feature-context-entry', features, localAdapter, [rpc, browserStorage]),
    deny('routes-no-driven', area('routes'), driven),
    restrict('local-rpc-callers', { pathNot: [app, area('routes'), driving] }, localAdapter, [
      driven,
      driving + '(?!functions/)',
    ]),
    ...Object.entries(presentation).map(([name, [source, allowed]]) =>
      restrict(name + '-composition-only', app + source + '/', modules, [
        area('shadcn'),
        contexts,
        app + '(?:' + allowed + ')/',
      ]),
    ),
    // RPC is a Feature capability. A Layout Loader can call a public Feature entry.
    deny('app-rpc-feature-only', { path: app, pathNot: features }, rpc),
    deny(
      'interfaces-no-application-or-persistence-api',
      '^src/interfaces/',
      contracts + '(?:application|persistence)\\.api\\.ts$',
    ),
    deny('transport-no-presentation', transport, app),
    restrict('root-route-public-dependencies', rootRoute, modules, [
      app,
      area('shadcn'),
      contexts,
      rootRoute,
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
      '^src/infrastructure/execution/execution-poll\\.server\\.ts$',
    ),
    restrict('infrastructure-http-neutral', infra + 'http/', modules, [
      infra + 'http/',
      area('core'),
    ]),
    deny('infrastructure-execution-injected-only', infra + 'execution/', modules),
    deny(
      'infrastructure-no-root-backedge',
      infra + '(?:http|execution|integrations|messaging|persistence)/',
      infra + '[^/]+\\.[cm]?tsx?$',
    ),
    restrict(
      'infrastructure-provider-isolation',
      providers + '([^/]+)/',
      providers,
      providers + '$1/',
    ),
    deny('integration-no-contexts', providers, contexts),
    deny('persistence-no-delivery', infra + 'persistence/', infra + 'messaging/'),
    deny(
      'persistence-storage-only',
      infra + 'persistence/',
      providers + '(?!firebase-admin/firestore/)',
    ),
    restrict('messaging-no-channel-or-source-storage', infra + 'messaging/', infra, [
      infra + 'messaging/',
      admin + 'firestore/',
    ]),
    deny(
      'integration-no-source-persistence',
      '^src/infrastructure/integrations/',
      '^src/infrastructure/persistence/',
    ),
    deny('app-no-route-imports', app, area('routes')),
    restrict('layout-public-entry', { pathNot: [layouts, tree] }, layouts, publicLayout),
    restrict('generated-layout-entry', tree, layouts, layouts + '[a-z-]+/[a-z-]+\\.route\\.tsx$'),
    restrict('layout-public-entry-cross-scope', layouts + '([^/]+)/', layouts, [
      layouts + '$1/',
      ...publicLayout,
    ]),
    restrict('feedback-ui-only', app + 'feedback/', modules, [area('shadcn'), app + 'i18n/']),
    restrict(
      'root-route-app-public-entry',
      rootRoute,
      app,
      app + '(pages|layouts|styles|features|i18n)/',
    ),
    deny('app-no-file-route-import', app, app + '(?:pages|layouts)/[^/]+/[^/]+\\.route\\.tsx$'),
    restrict(
      'feature-public-entry',
      { pathNot: app + '(features|workflows)/' },
      features,
      publicFeature,
    ),
    restrict('workflow-feature-public-entry', workflows, features, [
      ...publicFeature,
      features + '[^/]+/[^/]+-query-keys\\.model\\.ts$',
    ]),
    restrict('feature-no-cross-owner', features + '([^/]+)/', features, features + '$1/'),
    restrict(
      'feature-no-composition-layer',
      features,
      app,
      app + '(features|feedback|i18n|query)/',
    ),
    deny('query-no-app-dependencies', app + 'query/', '^src/'),
    deny('query-consumers', { pathNot: app + '(features|workflows)/' }, app + 'query/'),
    restrict('composition-public-entry', { pathNot: composition }, composition, publicComposition),
    restrict(
      'composition-public-entry-cross-scope',
      app + '(widgets|workflows)/([^/]+)/',
      composition,
      [app + '$1/$2/', publicComposition],
    ),
    restrict(
      'composition-index-own-capability',
      app + '(widgets|workflows)/([^/]+)/[^/]+\\.entry\\.ts$',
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
      '^src/bootstrap/(?:operations/|bootstrap-public\\.server\\.ts$)',
    ),
    deny(
      'app-live-collection-entry',
      app,
      '^src/infrastructure/integrations/firebase/client/firestore/firebase-(?:collection|use-observed-collection)\\.browser\\.ts$',
    ),
    // Keep separately loaded session and rendering handlers lazy.
    deny('transport-static-operation-entry', transport, {
      path: '^src/bootstrap/operations/',
      pathNot: '^src/bootstrap/operations/[^/]+/[^/]+-public\\.server\\.ts$',
      dynamic: false,
    }),
    restrict(
      'operation-entry-own-scope',
      '^src/bootstrap/operations/([^/]+)/[^/]+-public\\.server\\.ts$',
      modules,
      '^src/bootstrap/operations/$1/',
    ),
    deny(
      'bootstrap-firestore-native-private',
      area('bootstrap'),
      admin + 'firestore/firebase-admin-(?:native-transaction|transaction-scope)\\.server\\.ts$',
    ),
    restrict('external-context-public-entry', { pathNot: contexts }, contextCore, [
      publicContext,
      operation,
    ]),
    deny(
      'operation-contract-consumers',
      { pathNot: [contexts, transport, browser, area('bootstrap')] },
      operation,
    ),
    restrict(
      'context-cross-owner-public-entry',
      layerPath +
        '(?:domain|contracts|application|ports/(?:inbound|outbound))/(' +
        ownerPattern +
        ')-',
      contexts,
      [
        layerPath + '(?:domain|contracts|application|ports/(?:inbound|outbound))/$1-',
        contracts + 'public\\.api\\.ts$',
      ],
    ),
    deny(
      'app-transport-no-domain-barrel',
      '^src/interfaces/(app|routes|webhooks)/',
      contracts + 'public\\.api\\.ts$',
    ),
    deny(
      'browser-client-contract-only',
      browser,
      contracts + '(application|persistence)\\.api\\.ts$',
    ),
    deny('transport-no-openai-adapter', transport, '^src/infrastructure/integrations/openai/'),
    deny(
      'transport-context-contract-only',
      transport,
      contracts + '(application|persistence)\\.api\\.ts$',
    ),
    deny(
      'context-contract-no-use-case',
      {
        path: contracts,
        pathNot: contracts + 'application\\.api\\.ts$',
      },
      useCases,
    ),
    deny(
      'context-port-no-use-case',
      layerPath + 'ports/(?:inbound|outbound)/.+\\.(in|out)-port\\.ts$',
      useCases,
    ),
    deny(
      'adapter-no-application-entry',
      area('infrastructure'),
      contracts + 'application\\.api\\.ts$',
    ),
    restrict(
      'context-domain-inner-only',
      layerPath + 'domain/(' + ownerPattern + ')-',
      contexts,
      layerPath + 'domain/$1-',
    ),
    restrict(
      'context-application-inner-only',
      layerPath + 'application/(' + ownerPattern + ')-',
      layerPath + '(?:domain|contracts|application|ports/(?:inbound|outbound))/$1-',
      [
        layerPath + '(application|domain|ports/inbound|ports/outbound)/$1-',
        layerPath + 'contracts/$1-public\\.api\\.ts$',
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
    doNotFollow: { path: 'node_modules|^mocks/|^src/interfaces/app/i18n/generated/' },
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
