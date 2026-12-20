import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'
import { visibilityInput, visibilityOutput } from '../../../core/resource/resource-input.core.ts'

export const setVisibilityContract = {
  operationId: 'project.project.setVisibility',
  authentication: 'required',
  input: visibilityInput,
  output: visibilityOutput,
} as const satisfies OperationContract
