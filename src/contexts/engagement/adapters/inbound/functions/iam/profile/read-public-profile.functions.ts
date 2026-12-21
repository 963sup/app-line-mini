import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readPublicProfileContract } from '../../../../../contracts/social-profile-read-public-profile.contract.ts'
import { readPublicProfileForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readPublicProfileContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readPublicProfileContract.output,
      await withPrincipal(getRequest(), data, readPublicProfileForActor),
    ),
  )
