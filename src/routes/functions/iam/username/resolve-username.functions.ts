import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import * as v from 'valibot'
import { resolveUsernameContract } from '../../../../contexts/governance/organization/contracts/operations/username/resolve-username.contract.ts'
import { resolveUsernameForActor } from '../../../../bootstrap/operations/account/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(resolveUsernameContract.input))
  .handler(async ({ data }) =>
    v.parse(
      resolveUsernameContract.output,
      await withPrincipal(getRequest(), data, resolveUsernameForActor),
    ),
  )
