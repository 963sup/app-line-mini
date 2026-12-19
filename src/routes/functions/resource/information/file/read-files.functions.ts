import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { operationOutputFor } from '../../../../../core/operation/contract.ts'
import { readFilesContract } from '../../../../../contexts/operations/resource/contracts/operations/file/read-files.contract.ts'
import { readFilesForActor } from '../../../../../bootstrap/operations/content/index.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readFilesContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(readFilesContract, data),
      await withPrincipal(getRequest(), data, readFilesForActor),
    ),
  )
