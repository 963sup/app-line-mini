import { organizationRepositoryFields } from './repository-projection-fields.schema.ts'
import * as v from 'valibot'
import {
  hasDirectoryForkDisclosure,
  listRepositoriesContract,
} from './repository-list-repositories.contract.ts'

export const listOrganizationRepositoriesContract = {
  operationId: 'repository.repository.listOrganizationRepositories',
  authentication: 'required',
  http: { method: 'GET', path: '/api/orgs/$org/repos', status: 200 },
  input: v.strictObject({
    ...listRepositoriesContract.input.entries,
    sort: v.optional(v.picklist(['created', 'updated', 'pushed', 'full_name']), 'created'),
    type: v.optional(v.picklist(['all', 'public', 'private', 'forks', 'sources', 'member'])),
  }),
  output: v.union([
    v.array(
      v.pipe(
        v.object({
          ...listRepositoriesContract.output.options[0].item.entries,
          ...organizationRepositoryFields,
        }),
        v.check((row) => hasDirectoryForkDisclosure(row)),
      ),
    ),
    listRepositoriesContract.output.options[1],
  ]),
} as const
