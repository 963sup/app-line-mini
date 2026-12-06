import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { defineConfig, type UserConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import tailwindcss from '@tailwindcss/vite'

const featuresDir = 'docs/features'
function selectedCapabilities(): Set<string> {
  const selected = new Set<string>()
  if (existsSync(featuresDir)) {
    for (const file of readdirSync(featuresDir).filter((name) => name.endsWith('.json'))) {
      const decision = JSON.parse(readFileSync(featuresDir + '/' + file, 'utf8'))
      for (const name of decision.tanstack ?? []) selected.add(name)
    }
  }
  return selected
}

export default defineConfig(async ({ command, mode, isPreview }): Promise<UserConfig> => {
  const selected = selectedCapabilities()
  const devtools = command === 'serve' && !isPreview && process.env.TANSTACK_DEVTOOLS === '1'
  return {
    cacheDir: mode === 'firebase-local' ? '.data/firebase/vite' : undefined,
    server: { watch: { ignored: ['**/.data/repo-context/**'] } },
    define: {
      __FIREBASE_LOCAL__: command === 'serve' && !isPreview && mode === 'firebase-local',
      __TANSTACK_DEVTOOLS__: devtools,
      __TANSTACK_QUERY__: selected.has('react-query'),
      __TANSTACK_CAPABILITIES__: JSON.stringify([...selected]),
      __LINE_LOCAL_MOCK__: JSON.stringify(
        command === 'serve' && !isPreview && mode === 'firebase-local',
      ),
    },
    resolve: { tsconfigPaths: true },
    optimizeDeps: { exclude: ['@resvg/resvg-js'] },
    environments: {
      ssr: { optimizeDeps: { exclude: ['@resvg/resvg-js'] } },
    },
    plugins: [
      ...(devtools ? (await import('@tanstack/devtools-vite')).devtools() : []),
      ...(command === 'build' && process.env.TANSTACK_REDACT === '1'
        ? [(await import('@tanstack/redact/vite')).redact()]
        : []),
      tailwindcss(),
      tanstackStart({ spa: { enabled: process.env.VERCEL !== '1' } }),
      ...(command === 'build' && process.env.VERCEL === '1' ? [nitro({ preset: 'vercel', traceDeps: ['@fontsource/noto-sans-tc'] })] : []),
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
        name: 'exclude-line-mocks',
        apply: 'build',
        generateBundle(_options, bundle) {
          for (const output of Object.values(bundle)) {
            if (output.type !== 'chunk') continue
            const modules = [...output.moduleIds, ...output.imports, ...output.dynamicImports]
            if (this.environment.name === 'client') {
              const serverPackage = modules.find((id) =>
                /(?:@tanstack[/\\](?:ai|node-db-sqlite-persistence)|@line[/\\]bot-sdk|firebase-admin)(?:[/\\]|$)/.test(
                  id,
                ),
              )
              if (serverPackage) this.error('Server package in client output: ' + serverPackage)
            }
            const tooling = modules.find((id) =>
              /@tanstack[/\\](?:react-)?(?:[a-z-]+-)?devtools(?:[/\\]|$)/.test(id),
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
