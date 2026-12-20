import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import * as v from 'valibot'
import { setFollowContract } from '../../../../../contracts/social-follow-set-follow.contract.ts'
import { setFollowForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(setFollowContract.input))
  .handler(async ({ data }) =>
    v.parse(setFollowContract.output, await withPrincipal(getRequest(), data, setFollowForActor)),
  )
