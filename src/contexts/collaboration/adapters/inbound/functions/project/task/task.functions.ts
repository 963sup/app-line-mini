import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import * as v from 'valibot'
import { performTask } from '../../../../../../../bootstrap/operations/project/project-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { taskContract } from '../../../../../contracts/project-task-task.contract.ts'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(taskContract.input))
  .handler(async ({ data }) =>
    v.parse(taskContract.outputFor(data), await withPrincipal(getRequest(), data, performTask)),
  )
