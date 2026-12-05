import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../composition/auth.server'
import { operationResponse } from '../../../../integrations/http/server-function-middleware'
import { resourceFields } from '../../../../integrations/http/operation'
import { listRepositories } from '../../composition/repositories.server'

export const readRepositoryList = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator((input: { subject: string; ownerId: string }) =>
    resourceFields(input, ['subject', 'ownerId']),
  )
  .handler(({ data }) =>
    withPrincipal(getRequest(), data, (actor, input) =>
      actor.subject === input.subject
        ? listRepositories(actor, input)
        : { status: 'forbidden' as const },
    ),
  )
