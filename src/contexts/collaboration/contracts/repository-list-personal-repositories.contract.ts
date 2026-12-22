import * as v from 'valibot'
import { listRepositoriesContract } from './repository-list-repositories.contract.ts'

export const listPersonalRepositoriesContract = {
  operationId: 'repository.repository.listPersonalRepositories',
  authentication: 'required',
  http: { method: 'GET', path: '/api/user/repos', status: 200 },
  input: listRepositoriesContract.input,
  output: v.union([
    listRepositoriesContract.output.options[0],
    v.object({ ...listRepositoriesContract.output.options[1].entries, message: v.string() }),
  ]),
} as const
