import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../composition/auth.server'
import { operationResponse } from '../../../../integrations/http/server-function-middleware'
import { performProjectChange } from '../../composition/manage-project.server'
import { parseManageProject } from './manage-project.input'
import { resourceFields } from '../../../../integrations/http/operation'
export const submitProjectChange = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((input: unknown) => ({
    ...resourceFields(input, ['subject']),
    command: parseManageProject(input),
  }))
  .handler(({ data }) =>
    withPrincipal(getRequest(), data, (actor, input) =>
      actor.subject === input.subject
        ? performProjectChange(actor, input.command)
        : { status: 'forbidden' },
    ),
  )
