import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { createRouter, useRouter } from '@tanstack/react-router'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'

export function getRouter() {
  return createRouter({
    routeTree,
    defaultPendingComponent: () => <p role="status">{m.loading()}</p>,
    defaultErrorComponent: RouteError,
  })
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
