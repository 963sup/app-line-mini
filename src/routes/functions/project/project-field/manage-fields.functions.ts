import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { manageFieldsForActor } from '../../../../bootstrap/operations/project/project-field/manage-fields.server.ts'
import { contract } from '../../../../contexts/project/contracts/operations/project-field/manage-fields.contract.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((input: unknown) => v.parse(contract.input, input))
  .handler(async ({ data }) =>
    v.parse(contract.output, await withPrincipal(getRequest(), data, manageFieldsForActor)),
  )
