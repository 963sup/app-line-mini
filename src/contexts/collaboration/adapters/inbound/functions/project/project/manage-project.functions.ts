import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { operationOutputFor } from '../../../../../../../core/operation/operation-contract.core.ts'
import { resourceFieldSchema } from '../../../../../contracts/project-resource-fields.schema.ts'

import { performProjectChange } from '../../../../../../../bootstrap/operations/project/project-public.server.ts'
import { manageProjectContract } from '../../../../../contracts/project-manage-project.contract.ts'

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
