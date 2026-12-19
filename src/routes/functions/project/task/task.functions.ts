import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import * as v from 'valibot'
import { performTask } from '../../../../bootstrap/operations/project/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { taskContract } from '../../../../contexts/collaboration/project/contracts/operations/task/task.contract.ts'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(taskContract.input))
  .handler(async ({ data }) =>
    v.parse(taskContract.outputFor(data), await withPrincipal(getRequest(), data, performTask)),
  )
