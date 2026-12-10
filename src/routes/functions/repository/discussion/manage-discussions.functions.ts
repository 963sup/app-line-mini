import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { parseManageDiscussionsInput } from '../../../../contexts/repository/contracts/operations/discussion/manage-discussions.input.ts'
import { manageDiscussionsForActor } from '../../../../bootstrap/operations/repository/discussion/manage-discussions.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => parseManageDiscussionsInput(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, manageDiscussionsForActor))
