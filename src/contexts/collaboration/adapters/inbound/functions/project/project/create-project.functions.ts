import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter'
import { resourceFields } from '../../../../../../../core/resource/resource-input.core'
import * as v from 'valibot'
import { createProjectContract } from '../../../../../contracts/project-create-project.contract.ts'
import { createProjectForActor } from '../../../../../../../bootstrap/operations/project/project-public.server.ts'

// Older HTTP clients submit only the business fields. The UI also pins its original session.
const rpcInput = v.intersect([
  createProjectContract.input,
  v.pipe(
    v.unknown(),
    v.transform((value) => resourceFields(value, ['subject'])),
  ),
])

export const submitCreateProject = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(
    (input: { title: string; requestId: string; subject: string; organizationId?: string }) =>
      v.parse(rpcInput, input),
  )
  .handler(async ({ data }) =>
    v.parse(
      createProjectContract.output,
      await withPrincipal(getRequest(), data, createProjectForActor),
    ),
  )
