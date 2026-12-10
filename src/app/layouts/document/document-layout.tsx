import { lazy, Suspense, type ReactNode } from 'react'

declare const __TANSTACK_DEVTOOLS__: boolean

const Devtools = __TANSTACK_DEVTOOLS__ ? lazy(() => import('./tanstack-devtools')) : undefined

export function DocumentLayout({
  children,
  head,
  scripts,
}: {
  children: ReactNode
  head: ReactNode
  scripts: ReactNode
}) {
  return (
    <html lang="zh-Hant">
      <head>{head}</head>
      <body>
        <main>{children}</main>
        {Devtools && (
          <Suspense fallback={null}>
            <Devtools />
          </Suspense>
        )}
        {scripts}
      </body>
    </html>
  )
}
