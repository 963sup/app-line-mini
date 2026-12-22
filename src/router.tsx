import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { ClientOnly, createRouter, useRouter } from '@tanstack/react-router'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'

export function getRouter() {
  return createRouter({
    routeTree,
    defaultPendingComponent: RoutePending,
    defaultErrorComponent: RouteError,
  })
}

// The shared prerender has no browser locale. Keep its first render identical on every device.
function RoutePending() {
  return (
    <div role="status" className="mx-auto my-10 max-w-md px-6 text-sm text-muted-foreground">
      <ClientOnly fallback={<progress className="w-full" />}>{m.loading()}</ClientOnly>
    </div>
  )
}

function RouteError({ error }: ErrorComponentProps) {
  const router = useRouter()
  return (
    <>
      <p role="alert">{failureText(error)}</p>
      <button onClick={() => router.invalidate()}>{m.retry()}</button>
    </>
  )
}

declare module '@tanstack/react-router' {
  interface Register {
    router: Awaited<ReturnType<typeof getRouter>>
  }
}
