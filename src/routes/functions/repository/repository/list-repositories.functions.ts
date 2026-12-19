import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { resourceFieldSchema } from '../../../../core/resource/input.ts'
import { listRepositoriesContract } from '../../../../contexts/collaboration/repository/contracts/operations/repository/list-repositories.contract.ts'
import { listRepositoriesForActor } from '../../../../bootstrap/operations/repository/index.server.ts'

const input = v.intersect([
  listRepositoriesContract.input,
  v.object({
    subject: resourceFieldSchema,
    organizationMap: v.optional(v.boolean()),
    teamId: v.optional(resourceFieldSchema),
    repositoryId: v.optional(
      v.pipe(v.string(), v.regex(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i)),
    ),
  }),
])

export const readRepositoryList = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(input))
  .handler(async ({ data }) =>
    v.parse(
      listRepositoriesContract.output,
      await withPrincipal(getRequest(), data, listRepositoriesForActor),
    ),
  )
