import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { deleteProfileContract } from '../../../../../contracts/iam-profile-delete-profile.contract.ts'
import { deleteProfileForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const deleteProfile = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(deleteProfileContract.input))
  .handler(async ({ data }) =>
    v.parse(
      deleteProfileContract.output,
      await withPrincipal(getRequest(), data, deleteProfileForActor),
    ),
  )
