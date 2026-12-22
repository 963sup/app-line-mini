import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readAccountContract } from '../../../../../contracts/organization-directory-read-account.contract.ts'
import { readAccountForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const readAccount = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readAccountContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readAccountContract.output,
      await withPrincipal(getRequest(), data, readAccountForActor),
    ),
  )
