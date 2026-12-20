import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readLabelsContract } from '../../../../../contracts/repository-label-read-labels.contract.ts'
import { readLabelsForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readLabelsContract.input))
  .handler(async ({ data }) =>
    v.parse(readLabelsContract.output, await withPrincipal(getRequest(), data, readLabelsForActor)),
  )
