import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'
import { visibilityInput, visibilityOutput } from './repository-public.api.ts'

export const setVisibilityContract = {
  operationId: 'project.project.setVisibility',
  authentication: 'required',
  input: visibilityInput,
  output: visibilityOutput,
} as const satisfies OperationContract
