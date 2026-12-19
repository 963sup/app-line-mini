import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { manageFieldsForActor } from '../../../../bootstrap/operations/project/index.server.ts'
import { manageFieldsContract } from '../../../../contexts/collaboration/project/contracts/operations/project-field/manage-fields.contract.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageFieldsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      manageFieldsContract.output,
      await withPrincipal(getRequest(), data, manageFieldsForActor),
    ),
  )
