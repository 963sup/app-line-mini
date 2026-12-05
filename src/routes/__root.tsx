import { createRootRouteWithContext, HeadContent, Link, Scripts } from '@tanstack/react-router'

import { lazy, Suspense, type ReactNode } from 'react'
import styles from '../styles.css?url'

import type { QueryClient } from '@tanstack/react-query'

declare const __TANSTACK_DEVTOOLS__: boolean
const Devtools = __TANSTACK_DEVTOOLS__ ? lazy(() => import('./-tanstack-devtools')) : undefined

export const Route = createRootRouteWithContext<{ queryClient?: QueryClient }>()({
  head: () => ({
    links: [{ rel: 'stylesheet', href: styles }],
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'LINE Mini App' },
    ],
  }),
  notFoundComponent: () => <><h1>找不到頁面</h1><Link to="/">返回首頁</Link></>,
  shellComponent: Root,
})

function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-Hant">
      <head><HeadContent /></head>
      <body>
        <main>{children}</main>
        {Devtools && <Suspense fallback={null}><Devtools /></Suspense>}
        <Scripts />
      </body>
    </html>
  )
}
