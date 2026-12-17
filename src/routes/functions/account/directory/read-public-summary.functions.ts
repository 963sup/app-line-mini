import { createServerFn } from '@tanstack/react-start'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import * as v from 'valibot'
import { contract } from '../../../../contexts/account/contracts/operations/directory/read-public-summary.contract.ts'
import { publicAccountSummary } from '../../../../bootstrap/operations/account/index.server.ts'

export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(contract.input))
  .handler(async ({ data }) => v.parse(contract.output, await publicAccountSummary(data)))
