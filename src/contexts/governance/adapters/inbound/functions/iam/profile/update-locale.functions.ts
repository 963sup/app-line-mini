import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { updateLocaleContract } from '../../../../../contracts/iam-profile-update-locale.contract.ts'
import { changeUserProfile } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const updateLocale = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(updateLocaleContract.input))
  .handler(async ({ data }) =>
    v.parse(
      updateLocaleContract.output,
      await withPrincipal(getRequest(), data, changeUserProfile),
    ),
  )
