import { activeOwners, layerRoot } from './scripts/operation/operation-context-path.tool.ts'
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
for (const file of globSync('src/contexts/**/*.{ts,tsx,mts,cts}')) {
  if (!validModulePath(file)) throw new Error('Invalid context module, nesting or role: ' + file)
}
const layerPath = contexts + '[a-z-]+/'
const entry = (owner) => layerRoot(owner) + '/contracts/' + owner + '-public.api.ts'
const openai = area('infrastructure/integrations/openai')
const infra = area('infrastructure')
const providers = infra + 'integrations/'
const admin = providers + 'firebase-admin/'
const firebaseEnvironment = admin + 'firebase-admin-environment\\.server\\.ts$'
const exact = (file) => '^' + file.replaceAll('.', '\\.') + '$'

// Each exception is one existing source and its actual targets, including types.
// Remove with its last consumer. See infrastructure/README.md#infrastructure-standard.
const existingEdges = (name, from, target, entries) => [
  deny(name, { path: from, pathNot: Object.keys(entries).map(exact) }, target),
  ...Object.entries(entries).map(([source, allowed]) =>
    restrict(
      name + '-' + source.split('/').pop().split('.')[0],
      exact(source),
      target,
      allowed.map(exact),
    ),
  ),
]
const preferenceEntry = entry('preference')
const channelEntry = entry('channel')
const lineMessages = 'src/infrastructure/integrations/line/messaging/'
const storage = 'src/infrastructure/persistence/messaging/'
const protocol = lineMessages + 'delivery/line-protocol.protocol.ts'
const contracts = layerPath + 'contracts/' + ownerPattern + '-'
const publicFeature = [
  features + '[^/]+/[^/]+\\.entry\\.tsx?$',
  features + '[^/]+/[^/]+/[^/]+\\.entry\\.ts$',
]
const publicLayout = [
  layouts + '[a-z-]+/[a-z-]+-(?:[a-z-]+\\.layout|context\\.model|entry\\.view)\\.tsx?$',
  layouts +
    '(?:mini-app/mini-app-resource-navigation\\.view\\.tsx|repository/repository-(?:insight-labels|insight-sections|issue-labels|issue-views)\\.model\\.ts)$',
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
// Existing parent layout loaders read only their own public resource.
const layoutLoaders = ['project', 'repository'].map((owner) => ({
  source: layouts + owner + '/' + owner + '-main\\.route\\.tsx$',
  target: driving + 'functions/' + owner + '/' + owner + '/read-public-container\\.functions\\.ts$',
}))
const browserIntegration =
  '^src/infrastructure/integrations/(?:firebase/client/|line/(?:mini-app/line-(?:initialize|session|sharing|messaging|url)\\.protocol\\.ts$|messaging/chat/line-chat-export\\.browser\\.ts$|messaging/rich-menu/line-(?:grid|artwork)\\.protocol\\.ts)|google-maps/google-maps-(?:coordinates\\.protocol|interactive-map\\.browser)\\.ts)'
const cycle = { path: modules, circular: true }

export default {
  forbidden: [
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
      'adapter-own-context',
      contexts + '([a-z-]+)/adapters/',
      localAdapter,
      contexts + '$1/adapters/',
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
    deny('local-storage-no-provider', storageAdapter, providers + '(?!firebase-admin/firestore/)'),
    restrict(
      'local-adapter-callers',
      { pathNot: [localAdapter, area('bootstrap'), area('routes'), area('webhooks')] },
      localAdapter,
      rpc,
    ),
    deny('routes-no-driven', area('routes'), driven),
    restrict('local-rpc-callers', { pathNot: [app, area('routes'), driving] }, localAdapter, [
      driven,
      driving + '(?!functions/)',
    ]),
    ...Object.entries(presentation).map(([name, [source, allowed]]) =>
      restrict(
        name + '-composition-only',
        name === 'layout'
          ? {
              path: app + source + '/',
              pathNot: layoutLoaders.map(({ source: loaderSource }) => loaderSource),
            }
          : app + source + '/',
        modules,
        [area('shadcn'), contexts, app + '(?:' + allowed + ')/'],
      ),
    ),
    ...layoutLoaders.map(({ source, target }, index) =>
      restrict('layout-public-container-loader-' + index, source, modules, [
        area('shadcn'),
        contexts,
        app + '(?:' + presentation.layout[1] + ')/',
        target,
      ]),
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
      { path: providers + '([^/]+)/', pathNot: firebaseEnvironment },
      providers,
      providers + '$1/',
    ),
    restrict('firebase-admin-emulator-address', firebaseEnvironment, providers, [
      admin,
      providers + 'firebase/emulators/firebase-address\\.protocol\\.ts$',
    ]),
    ...existingEdges('integration-no-contexts', providers + '(?!openai/)', contexts, {
      [lineMessages + 'group/line-conversation-content.server.ts']: [channelEntry],
      [lineMessages + 'group/line-conversation-delivery.server.ts']: [
        preferenceEntry,
        channelEntry,
      ],
      [lineMessages + 'group/line-group-reply.protocol.ts']: [entry('workforce')],
      [lineMessages + 'messages/line-locale.protocol.ts']: [preferenceEntry],
      [lineMessages + 'messages/line-review-trial.server.ts']: [entry('organization')],
    }),
    deny('persistence-no-delivery', infra + 'persistence/', infra + 'messaging/'),
    ...existingEdges(
      'persistence-storage-only',
      infra + 'persistence/',
      providers + '(?!firebase-admin/firestore/)',
      {
        [storage + 'messaging-line-inbox.server.ts']: [
          protocol,
          lineMessages + 'events/line-events.protocol.ts',
        ],
        [storage + 'messaging-line-outbox.server.ts']: [
          protocol,
          lineMessages + 'delivery/line-retry-protocol.server.ts',
        ],
        [storage + 'messaging-line-notification-sessions.server.ts']: [
          'src/infrastructure/integrations/line/mini-app/service-message/line-client.server.ts',
        ],
      },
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
    // Only personal achievements still consume a live collection.
    // Do not broaden the set of consumers that may access the live observation implementation.
    deny(
      'app-live-collection-entry',
      {
        path: app,
        pathNot: [
          '^src/interfaces/app/features/account/achievement/account-achievements\\.view\\.tsx$',
        ],
      },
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
