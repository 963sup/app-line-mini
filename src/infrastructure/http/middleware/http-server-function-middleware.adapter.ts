import { createMiddleware } from '@tanstack/react-start'
import { setResponseHeader } from '@tanstack/react-start/server'

export const operationResponse = createMiddleware({ type: 'function' }).server(({ next }) => {
  setResponseHeader('Cache-Control', 'private, no-store')
  return next()
})
