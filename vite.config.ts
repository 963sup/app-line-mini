import { createHash } from 'node:crypto'
import firebaseConfig from './firebase.json' with { type: 'json' }
import { isLoopbackEmulator } from './src/infrastructure/integrations/firebase/emulators/address.ts'
import { defineConfig, resolveConfig, type UserConfig } from 'vite'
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
  const previous =
    owner === 'access' || owner === 'activity'
      ? `src/app/composition/${owner}/${operation}`
      : owner === 'rich-menu'
        ? 'src/app/routes/_mini-app/rich-menu/route.tsx'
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
    },
    resolve: { tsconfigPaths: true },
    optimizeDeps: { exclude: ['@resvg/resvg-js'] },
    environments: {
      client: {
        build: {
          manifest: true,
          rolldownOptions: {
            output: {
              codeSplitting: {
                groups: [
                  {
                    name: 'tanstack-db',
                    test: /[/]node_modules[/](?:@tanstack[/](?:react-db|db|db-ivm)|re2js)[/]/,
                    includeDependenciesRecursively: false,
                  },
                ],
              },
            },
          },
        },
      },
      ssr: { optimizeDeps: { exclude: ['@resvg/resvg-js'] } },
    },
    plugins: [
      ...(devtools ? (await import('@tanstack/devtools-vite')).devtools() : []),
      paraglideVitePlugin({ project: './project.inlang' }),
      tailwindcss(),
      tanstackStart({
        router: {
          routesDirectory: '.',
          // Mount the UI and HTTP Directory Routes without changing their URL or Route IDs.
          virtualRouteConfig: {
            type: 'root',
            file: 'routes/__root.tsx',
            children: [
              { type: 'physical', directory: 'app/routes', pathPrefix: '' },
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
          const members: Record<string, string[]> = {}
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
