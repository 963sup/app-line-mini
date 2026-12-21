import * as v from 'valibot'
import { ownActivityInput } from './workforce-own-activity.schema.ts'

/** The server resolves the authenticated actor's participation candidates, not arbitrary owners. */
export const listEligibleContract = {
  operationId: 'repository.activity.listEligible',
  authentication: 'required',
  input: ownActivityInput,
  output: v.union([
    v.object({ status: v.picklist(['forbidden', 'unauthenticated']) }),
    v.object({
      status: v.literal('ok'),
      repositories: v.array(
        v.object({
          ownerId: v.pipe(v.string(), v.nonEmpty()),
          repositoryId: v.pipe(v.string(), v.uuid()),
          name: v.string(),
          canManage: v.boolean(),
          ownerGeneration: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
        }),
      ),
    }),
  ]),
} as const
