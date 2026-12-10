import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { parseReadMilestonesInput } from '../../../../contexts/repository/contracts/operations/milestone/read-milestones.input.ts'
import { readMilestonesForActor } from '../../../../bootstrap/operations/repository/milestone/read-milestones.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => parseReadMilestonesInput(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, readMilestonesForActor))
