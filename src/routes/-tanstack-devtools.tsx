import { lazy, Suspense } from 'react'
import { TanStackDevtools, type TanStackDevtoolsReactPlugin } from '@tanstack/react-devtools'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'

declare const __TANSTACK_CAPABILITIES__: string[]

const Panels = lazy(async () => {
  const plugins: TanStackDevtoolsReactPlugin[] = [{ name: 'Router', render: <TanStackRouterDevtoolsPanel /> }]
  for (const capability of __TANSTACK_CAPABILITIES__) {
    switch (capability) {
      case 'react-query': {
        const { ReactQueryDevtoolsPanel } = await import('@tanstack/react-query-devtools')
        plugins.push({ name: 'Query', render: <ReactQueryDevtoolsPanel /> })
        break
      }
      case 'react-form': plugins.push((await import('@tanstack/react-form-devtools')).formDevtoolsPlugin()); break
      case 'react-table': plugins.push((await import('@tanstack/react-table-devtools')).tableDevtoolsPlugin()); break
      case 'react-hotkeys': plugins.push((await import('@tanstack/react-hotkeys-devtools')).hotkeysDevtoolsPlugin()); break
      case 'react-pacer': plugins.push((await import('@tanstack/react-pacer-devtools')).pacerDevtoolsPlugin()); break
      case 'ai-react': plugins.push((await import('@tanstack/react-ai-devtools')).aiDevtoolsPlugin()); break
    }
  }
  return { default: () => <TanStackDevtools plugins={plugins} /> }
})

export default function Devtools() {
  return <Suspense fallback={null}><Panels /></Suspense>
}
