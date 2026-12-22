import { createStartHandler, defaultStreamHandler } from '@tanstack/react-start/server'
import { createServerEntry } from '@tanstack/react-start/server-entry'
import { paraglideMiddleware } from './interfaces/app/i18n/generated/server.js'

// The renderer runs only after server handlers have had a chance to respond.
// Public username/slug routes must never turn an unmatched API request into a successful page.
const handleRequest = createStartHandler((ctx) => {
  const path = new URL(ctx.request.url).pathname
  if (path === '/api' || path.startsWith('/api/')) return new Response(null, { status: 404 })
  return defaultStreamHandler(ctx)
})

/** @public TanStack Start server loader entry. */
export default createServerEntry({
  fetch(request, ...args) {
    // Locale selection never changes API paths, server-function URLs or the original request.
    return paraglideMiddleware(request, () => handleRequest(request, ...args))
  },
})
