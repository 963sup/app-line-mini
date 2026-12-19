import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import * as v from 'valibot'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { searchResourcesContract } from '../../../../contexts/governance/iam/contracts/operations/search/search-resources.contract.ts'
import { searchResourcesForActor } from '../../../../bootstrap/operations/account/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(searchResourcesContract.input))
  .handler(async ({ data }) =>
    v.parse(
      searchResourcesContract.output,
      await withPrincipal(getRequest(), data, searchResourcesForActor),
    ),
  )
