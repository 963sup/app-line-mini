import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import * as v from 'valibot'
import { listAddressesContract } from '../../../../../contracts/organization-addresses-list-addresses.contract.ts'
import { listAddressesForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(listAddressesContract.input))
  .handler(async ({ data }) =>
    v.parse(
      listAddressesContract.output,
      await withPrincipal(getRequest(), data, listAddressesForActor),
    ),
  )
