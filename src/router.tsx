import { failureText } from './integrations/http/failure-text'
import { createRouter, useRouter, type ErrorComponentProps } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'

declare const __TANSTACK_QUERY__: boolean

export async function getRouter() {
  if (typeof window !== 'undefined' && window.location.hostname === 'line-mini-app-seven.vercel.app') {
    void import('./integrations/firebase/client/app-check')
      .then(({ verifyAppCheck }) => verifyAppCheck())
      .catch((error) => console.warn(error))
  }
  const queryClient = __TANSTACK_QUERY__ ? new (await import('@tanstack/react-query')).QueryClient() : undefined
  const router = createRouter({
    context: { queryClient },
    routeTree,
    defaultPendingComponent: () => <p role="status">載入中…</p>,
    defaultErrorComponent: RouteError,
  })
  if (__TANSTACK_QUERY__ && queryClient) {
    const { setupRouterSsrQueryIntegration } = await import('@tanstack/react-router-ssr-query')
    setupRouterSsrQueryIntegration({ router, queryClient })
  }
  return router
}

function RouteError({ error }: ErrorComponentProps) {
  const router = useRouter()
  return <><p role="alert">{failureText(error)}</p><button onClick={() => router.invalidate()}>重試</button></>
}

declare module '@tanstack/react-router' {
  interface Register {
    router: Awaited<ReturnType<typeof getRouter>>
  }
}
