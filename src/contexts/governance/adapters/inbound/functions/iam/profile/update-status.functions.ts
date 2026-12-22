import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { updateStatusContract } from '../../../../../contracts/iam-profile-update-status.contract.ts'
import { changeUserProfile } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const updateStatus = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(updateStatusContract.input))
  .handler(async ({ data }) =>
    v.parse(
      updateStatusContract.output,
      await withPrincipal(getRequest(), data, changeUserProfile),
    ),
  )
