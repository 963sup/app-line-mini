import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import * as v from 'valibot'
import { changeUsernameContract } from '../../../../../contracts/organization-username-change-username.contract.ts'
import { changeUsernameForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(changeUsernameContract.input))
  .handler(async ({ data }) =>
    v.parse(
      changeUsernameContract.output,
      await withPrincipal(getRequest(), data, changeUsernameForActor),
    ),
  )
