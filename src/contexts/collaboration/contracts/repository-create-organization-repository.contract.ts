import { createRepositoryContract } from './repository-create-repository.contract.ts'

export const createOrganizationRepositoryContract = {
  operationId: 'repository.repository.createOrganizationRepository',
  authentication: 'required',
  http: { method: 'POST', path: '/api/orgs/$org/repos', status: 201 },
  input: createRepositoryContract.input,
  output: createRepositoryContract.output,
} as const
