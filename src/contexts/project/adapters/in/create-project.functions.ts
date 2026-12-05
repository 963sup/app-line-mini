import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../composition/auth.server'
import { operationResponse } from '../../../../integrations/http/server-function-middleware'
import { resourceFields } from '../../../../integrations/http/operation'
import { parseCreateProject } from './create-project.input'
import { createProject } from '../../composition/create-project.server'

export const submitCreateProject = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(
    (input: { title: string; requestId: string; subject: string; organizationId?: string }) => ({
      ...parseCreateProject(input),
      ...resourceFields(input, ['subject']),
    }),
  )
  .handler(({ data }) =>
    withPrincipal(getRequest(), data, (actor, input) =>
      actor.subject === input.subject
        ? createProject(actor, input)
        : { status: 'forbidden' as const },
    ),
  )
