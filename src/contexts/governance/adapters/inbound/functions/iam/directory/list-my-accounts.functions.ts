import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { listMyAccountsContract } from '../../../../../contracts/organization-directory-list-my-accounts.contract.ts'
import { listMyAccountsForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const listMyAccounts = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(listMyAccountsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      listMyAccountsContract.output,
      await withPrincipal(getRequest(), data, listMyAccountsForActor),
    ),
  )
