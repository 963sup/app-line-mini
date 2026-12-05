interface RouteDecision {
  context: string
  operation: string
  pageLayout?: 'workspace'
  page?: string
  api: readonly string[]
}

export const endpoint = (d: RouteDecision) => '/api/' + d.context + '/' + d.operation
export function pageRouteId(d: Pick<RouteDecision, 'page' | 'pageLayout'>) {
  return d.page && (d.pageLayout === 'workspace' ? '/_workspace' : '') + d.page
}

export function featureRoutes(d: RouteDecision) {
  const page = pageRouteId(d)
  return {
    ...(d.api.includes('http') && { http: 'src/routes' + endpoint(d) + '.ts' }),
    ...(page && { page: 'src/routes' + page + (page.endsWith('/') ? 'index' : '') + '.tsx' }),
  }
}
