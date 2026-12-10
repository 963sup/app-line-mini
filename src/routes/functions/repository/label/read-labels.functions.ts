import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { parseReadLabelsInput } from '../../../../contexts/repository/contracts/operations/label/read-labels.input.ts'
import { readLabelsForActor } from '../../../../bootstrap/operations/repository/label/read-labels.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => parseReadLabelsInput(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, readLabelsForActor))
