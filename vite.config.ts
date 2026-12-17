import { guestMode } from './mocks/line/guest-mode.ts'
import { createHash } from 'node:crypto'
import firebaseConfig from './firebase.json' with { type: 'json' }
import { isLoopbackEmulator } from './src/infrastructure/integrations/firebase/emulators/address.ts'
import { defineConfig, resolveConfig } from 'vite'
import type { UserConfig, ViteDevServer } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import tailwindcss from '@tailwindcss/vite'
import { paraglideVitePlugin } from '@inlang/paraglide-js'

// Start hashes the source filename and extracted export for production RPC URLs.
function migratedServerFunctionId({
  filename,
  functionName,
}: {
  filename: string
  functionName: string
}) {
  const path = filename.replaceAll('\\', '/')
  const moved = /^src\/routes\/functions\/([^/]+)\/(.+)$/.exec(path)
  if (!moved) return undefined
  const [, owner, operation] = moved
  // Preserve the published Rich Menu render RPC ID independently of page placement.
  if (
    owner === 'rich-menu' &&
    operation === 'render.functions.ts' &&
    functionName === 'renderPng_createServerFn_handler'
  )
    return '425986b53aa6b4c3dbbad6db129e266c7dd137dfe9b8ad9cec8839f7e4992fa2'
  const previous =
    owner === 'access' || owner === 'activity'
      ? `src/app/composition/${owner}/${operation}`
      : `src/contexts/${owner}/adapters/in/${operation}`
  return createHash('sha256').update(`${previous}--${functionName}`).digest('hex')
}

export default defineConfig(async ({ command, mode, isPreview }): Promise<UserConfig> => {
  const lineDevelopment = command === 'serve' && !isPreview && mode === 'line-development'
  const firebaseLocal = command === 'serve' && !isPreview && mode === 'firebase-local'
  const developmentHost = lineDevelopment && new URL(process.env.LINE_DEV_ORIGIN!).hostname
  const devtools = command === 'serve' && !isPreview && process.env.TANSTACK_DEVTOOLS === '1'
  const emulatorPorts = firebaseLocal
    ? [
        [process.env.FIREBASE_AUTH_EMULATOR_HOST, firebaseConfig.emulators.auth.port],
        [process.env.FIRESTORE_EMULATOR_HOST, firebaseConfig.emulators.firestore.port],
      ].map(([address, port]) => {
        if (address === undefined) return port
        if (typeof address !== 'string' || !isLoopbackEmulator(address))
          throw new Error('Firebase 本機模式需要 loopback Emulator')
        return Number(address.split(':')[1])
      })
    : []
  return {
    envDir: firebaseLocal || lineDevelopment ? false : undefined,
    cacheDir: firebaseLocal ? '.data/firebase/vite' : undefined,
    server: {
      watch: { ignored: ['**/.data/**'] },
      ...(developmentHost
        ? {
            allowedHosts: [developmentHost],
            ws: { protocol: 'wss', host: developmentHost, clientPort: 443 },
            // Vite replaces fs.deny when configured. Extend the installed version's defaults.
            fs: {
              deny: [
                ...(await resolveConfig({ configFile: false, envDir: false }, 'serve')).server.fs
                  .deny,
                '**/.data/**',
                '**/firebase-export-*/**',
              ],
            },
          }
        : {}),
    },
    // Prerender and preview use the same loopback family regardless of DNS ordering.
    preview: { host: '127.0.0.1' },
    define: {
      __FIREBASE_LOCAL__: firebaseLocal,
      __FIREBASE_EMULATOR_PORTS__: JSON.stringify(emulatorPorts),
      __TANSTACK_DEVTOOLS__: devtools,
      __BUNDLED_CLIENT__: command === 'build',
    },
    resolve: { tsconfigPaths: true },
    optimizeDeps: { exclude: ['@resvg/resvg-js'] },
    environments: {
      client: {
        build: {
          manifest: true,
        },
      },
      ssr: { optimizeDeps: { exclude: ['@resvg/resvg-js'] } },
    },
    plugins: [
      ...(firebaseLocal && guestMode(process.env.VITE_MOCK_WORKSPACE)
        ? [
            {
              name: 'mock-line-guest',
              async configureServer(server: ViteDevServer) {
                const path = new URL('./mocks/line/guest.server.ts', import.meta.url).href
                const { guestChat } = await import(path)
                server.middlewares.use('/__mock/guest', guestChat)
                // Keep the simulated chat outside the MINI App's Firebase session lifecycle.
                server.middlewares.use('/__mock/chat', (_req, res, next) => {
                  void server
                    .transformIndexHtml(
                      '/__mock/chat',
                      '<!doctype html><html lang="zh-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LINE 私聊模擬</title></head><body><main id="chat"></main><script type="module" src="/mocks/line/mini-app/guest.tsx"></script></body></html>',
                    )
                    .then(
                      (html) =>
                        res
                          .writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
                          .end(html),
                      next,
                    )
                })
              },
            },
          ]
        : []),
      ...(devtools ? (await import('@tanstack/devtools-vite')).devtools() : []),
      paraglideVitePlugin({ project: './project.inlang' }),
      tailwindcss(),
      tanstackStart({
        router: {
          routesDirectory: '.',
          // Compose semantic page/layout files and HTTP Directory Routes with stable Route IDs.
          virtualRouteConfig: {
            type: 'root',
            file: 'routes/__root.tsx',
            children: [
              {
                type: 'layout',
                id: '_mini-app',
                file: 'app/layouts/mini-app/mini-app-route.tsx',
                children: [
                  { type: 'index', file: 'app/pages/global/entry-route.tsx' },
                  {
                    type: 'route',
                    path: '/$username/$slug/$section',
                    file: 'app/pages/repository/repository-section-slug-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/$username/$slug/$section/$number',
                    file: 'app/pages/repository/repository-item-slug-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/$username/$slug',
                    file: 'app/pages/repository/repository-slug-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/orgs/$username/teams/$slug',
                    file: 'app/pages/team/organization-team-address-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/enterprises/$username/teams/$slug',
                    file: 'app/pages/team/enterprise-team-address-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/$username/teams/$slug',
                    file: 'app/pages/team/team-slug-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/$username',
                    file: 'app/pages/profile/username-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/dashboard',
                    file: 'app/pages/global/dashboard-route.tsx',
                  },
                  { type: 'route', path: '/explore', file: 'app/pages/explore/explore-route.tsx' },
                  { type: 'route', path: '/feed', file: 'app/pages/global/feed-route.tsx' },
                  { type: 'route', path: '/gists', file: 'app/pages/account/gists-route.tsx' },
                  { type: 'route', path: '/home', file: 'app/pages/global/home-route.tsx' },
                  {
                    type: 'route',
                    path: '/notifications',
                    file: 'app/pages/notification/notifications-route.tsx',
                  },
                  { type: 'route', path: '/points', file: 'app/pages/points/points-route.tsx' },
                  {
                    type: 'route',
                    path: '/profile',
                    file: 'app/pages/profile/profile-route.tsx',
                    children: [
                      { type: 'index', file: 'app/pages/profile/current-profile-route.tsx' },
                      {
                        type: 'route',
                        path: '/$accountId',
                        file: 'app/pages/profile/account-profile-route.tsx',
                      },
                    ],
                  },
                  {
                    type: 'route',
                    path: '/reminders',
                    file: 'app/pages/account/reminders-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/rich-menu',
                    file: 'app/pages/rich-menu/rich-menu-route.tsx',
                  },
                  { type: 'route', path: '/search', file: 'app/pages/explore/search-route.tsx' },
                  {
                    type: 'route',
                    path: '/sponsors',
                    file: 'app/pages/account/sponsors-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/announcements',
                    file: 'app/pages/announcement/announcements-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/calendar',
                    file: 'app/pages/calendar/calendar-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/chat-import',
                    file: 'app/pages/conversation/chat-import-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/finance/applications',
                    file: 'app/pages/finance/finance-applications-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/finance/approvals',
                    file: 'app/pages/finance/finance-approvals-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/finance/budget',
                    file: 'app/pages/finance/finance-budget-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/finance/ledger',
                    file: 'app/pages/finance/finance-ledger-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/finance/reconciliation',
                    file: 'app/pages/finance/finance-reconciliation-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/geolocation',
                    file: 'app/pages/geolocation/geolocation-page.tsx',
                  },
                  { type: 'route', path: '/tasks', file: 'app/pages/project/tasks-route.tsx' },
                  {
                    type: 'route',
                    path: '/quick/participation',
                    file: 'app/pages/quick/participation-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/quick/report',
                    file: 'app/pages/quick/report-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/quick/appointment',
                    file: 'app/pages/quick/appointment-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/templates',
                    file: 'app/pages/repository/templates-page.tsx',
                  },
                  {
                    type: 'route',
                    path: '/browse/$section',
                    file: 'app/pages/global/browse-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/enterprises/$enterpriseId',
                    file: 'app/pages/account/enterprise-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/organizations/$organizationId/',
                    file: 'app/pages/account/organization-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/orgs/$username/projects/$projectNumber',
                    file: 'app/pages/project/organization-project-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/projects/$ownerId/',
                    file: 'app/pages/project/owner-projects-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/projects/$ownerId/$projectNumber',
                    file: 'app/layouts/project/project-route.tsx',
                    children: [
                      { type: 'index', file: 'app/pages/project/project-items-route.tsx' },
                      {
                        type: 'route',
                        path: '/insights',
                        file: 'app/pages/project/project-insights-page.tsx',
                      },
                      {
                        type: 'route',
                        path: '/settings',
                        file: 'app/pages/project/project-settings-route.tsx',
                      },
                      {
                        type: 'route',
                        path: '/views/$viewId',
                        file: 'app/pages/project/project-view-route.tsx',
                      },
                    ],
                  },
                  {
                    type: 'route',
                    path: '/repositories/$ownerId/',
                    file: 'app/pages/repository/owner-repositories-route.tsx',
                  },
                  {
                    type: 'route',
                    path: '/repositories/$ownerId/$repositoryId',
                    file: 'app/layouts/repository/repository-route.tsx',
                    children: [
                      { type: 'index', file: 'app/pages/repository/repository-index-route.tsx' },
                      {
                        type: 'route',
                        path: '/location',
                        file: 'app/pages/repository/location-route.tsx',
                      },
                      {
                        type: 'route',
                        path: '/actions',
                        file: 'app/layouts/repository/actions-route.tsx',
                        children: [
                          { type: 'index', file: 'app/pages/repository/actions-route.tsx' },
                          {
                            type: 'route',
                            path: '/activity',
                            file: 'app/pages/repository/activity-page.tsx',
                          },
                          {
                            type: 'route',
                            path: '/runs/$runId',
                            file: 'app/pages/repository/action-run-route.tsx',
                          },
                        ],
                      },
                      {
                        type: 'route',
                        path: '/activity',
                        file: 'app/pages/repository/activity-redirect-route.tsx',
                      },
                      {
                        type: 'route',
                        path: '/content',
                        file: 'app/layouts/repository/content-route.tsx',
                        children: [
                          { type: 'index', file: 'app/pages/repository/content-index-route.tsx' },
                          {
                            type: 'route',
                            path: '/branches',
                            file: 'app/pages/repository/branches-route.tsx',
                          },
                          {
                            type: 'route',
                            path: '/commits',
                            file: 'app/pages/repository/commits-route.tsx',
                          },
                          {
                            type: 'route',
                            path: '/versions',
                            file: 'app/pages/repository/versions-route.tsx',
                          },
                          {
                            type: 'route',
                            path: '/slots',
                            file: 'app/pages/repository/slots-route.tsx',
                          },
                          {
                            type: 'route',
                            path: '/documents',
                            file: 'app/pages/repository/documents-route.tsx',
                          },
                          {
                            type: 'route',
                            path: '/files/',
                            file: 'app/pages/repository/files-route.tsx',
                          },
                          {
                            type: 'route',
                            path: '/files/$fileId',
                            file: 'app/pages/repository/file-details-route.tsx',
                          },
                        ],
                      },
                      { type: 'route', path: '/fork', file: 'app/pages/repository/fork-route.tsx' },
                      {
                        type: 'route',
                        path: '/insights',
                        file: 'app/layouts/repository/insights-route.tsx',
                        children: [
                          { type: 'index', file: 'app/pages/repository/insights-index-route.tsx' },
                          {
                            type: 'route',
                            path: '/$section',
                            file: 'app/pages/repository/insights-route.tsx',
                          },
                        ],
                      },
                      {
                        type: 'route',
                        path: '/issues',
                        file: 'app/layouts/repository/issues-route.tsx',
                        children: [
                          { type: 'index', file: 'app/pages/repository/issues-route.tsx' },
                          {
                            type: 'route',
                            path: '/$issueNumber',
                            file: 'app/pages/repository/issue-details-route.tsx',
                          },
                        ],
                      },
                      {
                        type: 'route',
                        path: '/labels',
                        file: 'app/pages/repository/labels-page.tsx',
                      },
                      {
                        type: 'route',
                        path: '/milestones',
                        file: 'app/pages/repository/milestones-page.tsx',
                      },
                      {
                        type: 'route',
                        path: '/projects',
                        file: 'app/pages/repository/repository-projects-route.tsx',
                      },
                      {
                        type: 'route',
                        path: '/pulls',
                        file: 'app/pages/repository/pulls-route.tsx',
                      },
                      {
                        type: 'route',
                        path: '/security',
                        file: 'app/pages/repository/security-route.tsx',
                      },
                      {
                        type: 'route',
                        path: '/pulse',
                        file: 'app/pages/repository/pulse-route.tsx',
                      },
                      {
                        type: 'route',
                        path: '/settings',
                        file: 'app/pages/repository/repository-settings-route.tsx',
                      },
                      {
                        type: 'route',
                        path: '/views',
                        file: 'app/pages/repository/repository-views-route.tsx',
                      },
                      {
                        type: 'route',
                        path: '/discussions/',
                        file: 'app/pages/repository/discussions-route.tsx',
                      },
                      {
                        type: 'route',
                        path: '/discussions/$discussionNumber',
                        file: 'app/pages/repository/discussion-details-route.tsx',
                      },
                      {
                        type: 'route',
                        path: '/files/',
                        file: 'app/pages/repository/files-redirect-route.tsx',
                      },
                      {
                        type: 'route',
                        path: '/files/$fileId',
                        file: 'app/pages/repository/file-details-redirect-route.tsx',
                      },
                      {
                        type: 'route',
                        path: '/wiki/',
                        file: 'app/pages/repository/wiki-route.tsx',
                      },
                      {
                        type: 'route',
                        path: '/wiki/$slug',
                        file: 'app/pages/repository/wiki-article-route.tsx',
                      },
                    ],
                  },
                  {
                    type: 'route',
                    path: '/organizations/$organizationId/teams/$teamId/{-$teamPage}',
                    file: 'app/pages/team/team-route.tsx',
                  },
                ],
              },
              { type: 'physical', directory: 'routes/api', pathPrefix: '/api' },
            ],
          },
          routeFileIgnorePattern: '^handlers$',
        },
        serverFns: { generateFunctionId: migratedServerFunctionId },
        importProtection: { enabled: true, behavior: 'error' },
        spa: { enabled: process.env.VERCEL !== '1' },
      }),
      ...(command === 'build' && process.env.VERCEL === '1'
        ? [nitro({ preset: 'vercel', traceDeps: ['@fontsource/noto-sans-tc'] })]
        : []),
      react(),
      {
        name: 'preview-spa-shell',
        configurePreviewServer(server) {
          if (!isPreview) return
          server.middlewares.use((request, _response, next) => {
            const path = (request.url ?? '/').split('?')[0]
            const document =
              ['GET', 'HEAD'].includes(request.method ?? '') &&
              request.headers.accept?.includes('text/html')
            if (document && !/^\/(api|_serverFn|assets)(\/|$)/.test(path) && !path.includes('.'))
              request.url = '/_shell.html'
            next()
          })
        },
      },
      {
        name: 'client-loading-membership',
        apply: 'build',
        generateBundle(_options, bundle) {
          if (this.environment.name !== 'client') return
          const members: Record<string, Array<string>> = {}
          const root = process.cwd().replaceAll('\\\\', '/') + '/'
          for (const output of Object.values(bundle)) {
            if (output.type !== 'chunk') continue
            members[output.fileName] = Object.entries(output.modules)
              .flatMap(([id, info]) => {
                if (!info.renderedLength) return []
                const normalized = id.replaceAll('\\\\', '/')
                const packagePath = normalized.lastIndexOf('/node_modules/')
                if (packagePath !== -1) return [normalized.slice(packagePath + 1)]
                if (normalized.startsWith(root + 'src/')) return [normalized.slice(root.length)]
                return []
              })
              .sort()
          }
          this.emitFile({
            type: 'asset',
            fileName: '.vite/loading-membership.json',
            source: JSON.stringify(members),
          })
        },
      },
      {
        name: 'exclude-line-mocks',
        apply: 'build',
        generateBundle(_options, bundle) {
          for (const output of Object.values(bundle)) {
            if (output.type !== 'chunk') continue
            const modules = [...output.moduleIds, ...output.imports, ...output.dynamicImports]
            if (this.environment.name === 'client') {
              const serverPackage = modules.find((id) =>
                /(?:@tanstack[/\\](?:ai|node-db-sqlite-persistence)|@line[/\\]bot-sdk|@resvg[/\\]resvg-js|@vercel[/\\]oidc|google-auth-library|firebase-admin)(?:[/\\]|$)/.test(
                  id,
                ),
              )
              if (serverPackage) this.error('Server package in client output: ' + serverPackage)
            }
            const tooling = modules.find((id) =>
              /(?:@tanstack[/\\](?:react-)?(?:[a-z-]+-)?devtools(?:[/\\]|$)|src[/\\]app[/\\]layouts[/\\]devtools[/\\])/.test(
                id,
              ),
            )
            if (tooling) this.error('Development panel in production output: ' + tooling)
            const mock = modules.find((id) =>
              /(?:^|[/\\])(?:mocks[/\\]|@line[/\\]liff-mock(?:[/\\]|$))/.test(id),
            )
            if (mock) this.error(`LINE mock in build output: ${mock}`)
          }
        },
      },
    ],
  }
})
