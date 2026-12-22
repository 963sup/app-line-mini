import * as v from 'valibot'
import {
  accessVersion,
  collaboratorAddress,
  collaboratorResult,
} from './repository-collaborator.schema.ts'

export const addCollaboratorContract = {
  operationId: 'repository.access.addCollaborator',
  authentication: 'required',
  http: { method: 'PUT', path: '/api/repos/$owner/$repo/collaborators/$username', status: 204 },
  input: v.strictObject({
    ...collaboratorAddress,
    expectedVersion: accessVersion,
    permission: v.optional(v.picklist(['pull', 'push', 'triage', 'maintain', 'admin']), 'push'),
  }),
  output: collaboratorResult,
} as const
