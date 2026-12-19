import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import * as v from 'valibot'
import { setFollowContract } from '../../../../contexts/engagement/social/contracts/operations/follow/set-follow.contract.ts'
import { setFollowForActor } from '../../../../bootstrap/operations/account/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(setFollowContract.input))
  .handler(async ({ data }) =>
    v.parse(setFollowContract.output, await withPrincipal(getRequest(), data, setFollowForActor)),
  )
