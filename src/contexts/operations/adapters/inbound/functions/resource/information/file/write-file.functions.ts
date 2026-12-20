import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { writeFileContract } from '../../../../../../contracts/resource-file-write-file.contract.ts'
import { writeFileForActor } from '../../../../../../../../bootstrap/operations/content/content-public.server.ts'
import { withPrincipal } from '../../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(writeFileContract.input))
  .handler(async ({ data }) =>
    v.parse(writeFileContract.output, await withPrincipal(getRequest(), data, writeFileForActor)),
  )
