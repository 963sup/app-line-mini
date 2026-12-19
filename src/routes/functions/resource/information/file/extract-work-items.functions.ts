import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { extractWorkItemsContract } from '../../../../../contexts/operations/resource/contracts/operations/file/extract-work-items.contract.ts'
import { extractWorkItemsForActor } from '../../../../../bootstrap/operations/content/index.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(extractWorkItemsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      extractWorkItemsContract.output,
      await withPrincipal(getRequest(), data, extractWorkItemsForActor),
    ),
  )
