import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../composition/auth.server'
import { operationResponse } from '../../../../integrations/http/server-function-middleware'
import { perform } from '../../composition/read-pulse.server'

export const readPulse = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((input: { repositoryId: string; days: 7 | 30; subject: string }) => {
    if (
      !input ||
      typeof input.repositoryId !== 'string' ||
      !input.repositoryId ||
      input.repositoryId.includes('/') ||
      typeof input.subject !== 'string' ||
      (input.days !== 7 && input.days !== 30)
    )
      throw new Error('無效的 Pulse 查詢')
    return input
  })
  .handler(({ data }) => withPrincipal(getRequest(), data, perform))
