import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { parseManageMilestonesInput } from '../../../../contexts/repository/contracts/operations/milestone/manage-milestones.input.ts'
import { manageMilestonesForActor } from '../../../../bootstrap/operations/repository/milestone/manage-milestones.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => parseManageMilestonesInput(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, manageMilestonesForActor))
