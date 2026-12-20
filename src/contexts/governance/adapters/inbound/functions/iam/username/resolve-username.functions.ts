import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import * as v from 'valibot'
import { resolveUsernameContract } from '../../../../../contracts/organization-username-resolve-username.contract.ts'
import { resolveUsernameForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(resolveUsernameContract.input))
  .handler(async ({ data }) =>
    v.parse(
      resolveUsernameContract.output,
      await withPrincipal(getRequest(), data, resolveUsernameForActor),
    ),
  )
