import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { writeFileContract } from '../../../../../contexts/operations/resource/contracts/operations/file/write-file.contract.ts'
import { writeFileForActor } from '../../../../../bootstrap/operations/content/index.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(writeFileContract.input))
  .handler(async ({ data }) =>
    v.parse(writeFileContract.output, await withPrincipal(getRequest(), data, writeFileForActor)),
  )
