import { createMiddleware } from '@tanstack/react-start'
import { setResponseHeader } from '@tanstack/react-start/server'

export const operationResponse = createMiddleware({ type: 'function' }).server(({ next }) => {
  setResponseHeader('Cache-Control', 'private, no-store')
  return next()
})

export const previewOperation = createMiddleware({ type: 'function' }).server(({ next }) => {
  if (!__LINE_LOCAL_MOCK__) throw new Response(null, { status: 404 })
  return next()
})
