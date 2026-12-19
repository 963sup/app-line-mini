import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { readPublicProfileContract } from '../../../../contexts/governance/iam/contracts/operations/profile/read-public-profile.contract.ts'
import { readPublicProfileForActor } from '../../../../bootstrap/operations/account/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readPublicProfileContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readPublicProfileContract.output,
      await withPrincipal(getRequest(), data, readPublicProfileForActor),
    ),
  )
