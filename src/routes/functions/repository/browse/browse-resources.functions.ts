import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import * as v from 'valibot'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { browseResourcesContract } from '../../../../contexts/collaboration/repository/contracts/operations/browse/browse-resources.contract.ts'
import { browseResourcesForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(browseResourcesContract.input))
  .handler(async ({ data }) =>
    v.parse(
      browseResourcesContract.output,
      await withPrincipal(getRequest(), data, browseResourcesForActor),
    ),
  )
