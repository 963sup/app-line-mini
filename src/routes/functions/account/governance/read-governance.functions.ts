import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { contract } from '../../../../contexts/account/contracts/operations/governance/read-governance.contract.ts'
import { readGovernanceForActor } from '../../../../bootstrap/operations/account/governance/read-governance.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator((data: unknown) => v.parse(contract.input, data))
  .handler(async ({ data }) =>
    v.parse(contract.output, await withPrincipal(getRequest(), data, readGovernanceForActor)),
  )
