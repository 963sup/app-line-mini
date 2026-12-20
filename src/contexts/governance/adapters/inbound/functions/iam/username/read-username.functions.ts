import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import * as v from 'valibot'
import { readUsernameContract } from '../../../../../contracts/organization-username-read-username.contract.ts'
import { readManagedUsername } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readUsernameContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readUsernameContract.output,
      await withPrincipal(getRequest(), data, readManagedUsername),
    ),
  )
