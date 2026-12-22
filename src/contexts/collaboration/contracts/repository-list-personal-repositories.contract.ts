import { listRepositoriesContract } from './repository-list-repositories.contract.ts'

export const listPersonalRepositoriesContract = {
  operationId: 'repository.repository.listPersonalRepositories',
  authentication: 'required',
  http: { method: 'GET', path: '/api/user/repos', status: 200 },
  input: listRepositoriesContract.input,
  output: listRepositoriesContract.output,
} as const
