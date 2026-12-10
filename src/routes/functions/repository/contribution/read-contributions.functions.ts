import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import * as v from 'valibot'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import {
  contributionSummary,
  contributionDetails,
  repositoryContributors,
} from '../../../../bootstrap/operations/repository/contribution/read-contributions.server.ts'
const id = v.pipe(v.string(), v.minLength(1), v.maxLength(512))
const scope = { profileId: id, year: v.optional(v.number()) }
export const readSummary = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.object(scope))
  .handler(({ data }) =>
    withPrincipal(getRequest(), data, async (actor, input) => ({
      status: 'ok' as const,
      ...(await contributionSummary(actor, input)),
    })),
  )
export const readDetails = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(
    v.object({
      ...scope,
      repositoryId: id,
      date: v.string(),
      after: v.optional(v.object({ time: v.number(), id })),
    }),
  )
  .handler(({ data }) =>
    withPrincipal(getRequest(), data, async (actor, input) => ({
      status: 'ok' as const,
      ...(await contributionDetails(actor, input)),
    })),
  )

export const readContributors = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(
    v.object({
      ownerId: id,
      repositoryId: v.pipe(
        id,
        v.check((value) => !value.includes('/')),
      ),
    }),
  )
  .handler(({ data }) => withPrincipal(getRequest(), data, repositoryContributors))
