import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import * as v from 'valibot'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { contract } from '../../../../contexts/iam/contracts/operations/all/list-global-resources.contract.ts'
import { listGlobalResourcesForActor } from '../../../../bootstrap/operations/account/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(contract.input))
  .handler(async ({ data }) =>
    v.parse(contract.output, await withPrincipal(getRequest(), data, listGlobalResourcesForActor)),
  )
