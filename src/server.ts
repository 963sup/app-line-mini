import handler, { createServerEntry } from '@tanstack/react-start/server-entry'
import { paraglideMiddleware } from './app/i18n/generated/server.js'

export default createServerEntry({
  fetch(request, ...args) {
    // Locale selection never changes API paths, server-function URLs or the original request.
    return paraglideMiddleware(request, () => handler.fetch(request, ...args))
  },
})
