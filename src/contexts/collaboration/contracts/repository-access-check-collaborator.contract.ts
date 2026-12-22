import * as v from 'valibot'
import { collaboratorAddress, collaboratorResult } from './repository-collaborator.schema.ts'

export const checkCollaboratorContract = {
  operationId: 'repository.access.checkCollaborator',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/collaborators/$username', status: 204 },
  input: v.strictObject({ ...collaboratorAddress }),
  output: collaboratorResult,
} as const
