import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { resourceFields } from '../../../../../core/resource/input.ts'
import { projectHit, repositoryHit } from '../../resource-hit.ts'

function parseBrowseResourcesInput(input: unknown) {
  return resourceFields(input, ['subject', 'ownerId'])
}

export const contract = {
  operationId: 'explore.resources.browse',
  authentication: 'required',
  input: v.pipe(v.unknown(), v.transform(parseBrowseResourcesInput)),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      repositories: v.array(repositoryHit),
      projects: v.array(projectHit),
    }),
    v.object({ status: v.picklist(['unauthenticated', 'forbidden']) }),
  ]),
} as const satisfies OperationContract
