import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { resourceFieldSchema } from '../../../../../contracts/repository-resource-fields.schema.ts'

import { listRepositoriesContract } from '../../../../../contracts/repository-list-repositories.contract.ts'
import { listRepositoriesForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'

const input = v.intersect([
  listRepositoriesContract.input,
  v.object({
    subject: resourceFieldSchema,
    outside: v.optional(v.literal(true)),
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
      listRepositoriesContract.rpcOutput,
      await withPrincipal(getRequest(), data, listRepositoriesForActor),
    ),
  )
