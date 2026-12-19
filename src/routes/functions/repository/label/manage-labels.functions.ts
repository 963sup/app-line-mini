import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { manageLabelsContract } from '../../../../contexts/collaboration/repository/contracts/operations/label/manage-labels.contract.ts'
import { manageLabelsForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageLabelsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      manageLabelsContract.output,
      await withPrincipal(getRequest(), data, manageLabelsForActor),
    ),
  )
