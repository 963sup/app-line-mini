import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { resourceFieldSchema } from '../../../../core/resource/input.ts'
import { performProjectChange } from '../../../../bootstrap/operations/project/index.server.ts'
import { manageProjectContract } from '../../../../contexts/collaboration/project/contracts/operations/project/manage-project.contract.ts'

const rpcInput = v.intersect([
  manageProjectContract.input,
  v.object({ subject: resourceFieldSchema }),
])
export const submitProjectChange = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(rpcInput))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(manageProjectContract, data),
      await withPrincipal(getRequest(), data, performProjectChange),
    ),
  )
