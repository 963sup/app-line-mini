import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { extractWorkItemsContract } from '../../../../../../contracts/resource-file-extract-work-items.contract.ts'
import { extractWorkItemsForActor } from '../../../../../../../../bootstrap/operations/content/content-public.server.ts'
import { withPrincipal } from '../../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(extractWorkItemsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      extractWorkItemsContract.output,
      await withPrincipal(getRequest(), data, extractWorkItemsForActor),
    ),
  )
