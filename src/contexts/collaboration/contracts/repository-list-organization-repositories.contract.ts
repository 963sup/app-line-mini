import { listRepositoriesContract } from './repository-list-repositories.contract.ts'

export const listOrganizationRepositoriesContract = {
  operationId: 'repository.repository.listOrganizationRepositories',
  authentication: 'required',
  http: { method: 'GET', path: '/api/orgs/$org/repos', status: 200 },
  input: listRepositoriesContract.input,
  output: listRepositoriesContract.output,
} as const
