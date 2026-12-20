import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { operationOutputFor } from '../../../../../../../../core/operation/operation-contract.core.ts'
import { readFilesContract } from '../../../../../../contracts/resource-file-read-files.contract.ts'
import { readFilesForActor } from '../../../../../../../../bootstrap/operations/content/content-public.server.ts'
import { withPrincipal } from '../../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readFilesContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(readFilesContract, data),
      await withPrincipal(getRequest(), data, readFilesForActor),
    ),
  )
