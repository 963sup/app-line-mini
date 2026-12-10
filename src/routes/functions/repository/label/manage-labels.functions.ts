import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { parseManageLabelsInput } from '../../../../contexts/repository/contracts/operations/label/manage-labels.input.ts'
import { manageLabelsForActor } from '../../../../bootstrap/operations/repository/label/manage-labels.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => parseManageLabelsInput(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, manageLabelsForActor))
