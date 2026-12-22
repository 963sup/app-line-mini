import * as v from 'valibot'
import {
  accessVersion,
  collaboratorAddress,
  collaboratorResult,
} from './repository-collaborator.schema.ts'

export const removeCollaboratorContract = {
  operationId: 'repository.access.removeCollaborator',
  authentication: 'required',
  http: { method: 'DELETE', path: '/api/repos/$owner/$repo/collaborators/$username', status: 204 },
  input: v.strictObject({ ...collaboratorAddress, expectedVersion: accessVersion }),
  output: collaboratorResult,
} as const
