import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { setStarContract } from '../../../../contexts/collaboration/repository/contracts/operations/star/set-star.contract.ts'
import { setStarForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(setStarContract.input))
  .handler(async ({ data }) =>
    v.parse(setStarContract.output, await withPrincipal(getRequest(), data, setStarForActor)),
  )
