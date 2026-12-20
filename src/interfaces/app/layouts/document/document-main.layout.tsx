import { Suspense, lazy, useEffect } from 'react'
import type { ReactNode } from 'react'
import { getLocale } from '@/interfaces/app/i18n/generated/runtime.js'

declare const __TANSTACK_DEVTOOLS__: boolean

const Devtools = __TANSTACK_DEVTOOLS__
  ? lazy(() => import('./document-tanstack-devtools.view'))
  : undefined

export function DocumentLayout({
  children,
  head,
  scripts,
}: {
  children: ReactNode
  head: ReactNode
  scripts: ReactNode
}) {
  const locale = getLocale()
  // A prerendered SPA shell has no per-request cookie. Synchronize only the lang attribute after hydration.
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  return (
    <html lang={locale} suppressHydrationWarning>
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
