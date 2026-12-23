import { repositoryDetailFields } from './repository-projection.schema.ts'
import { utcTimestamp } from './repository-resource-fields.schema.ts'
import * as v from 'valibot'
import { listRepositoriesContract } from './repository-list-repositories.contract.ts'

export const listPersonalRepositoriesContract = {
  operationId: 'repository.repository.listPersonalRepositories',
  authentication: 'required',
  http: { method: 'GET', path: '/api/user/repos', status: 200 },
  input: v.pipe(
    v.strictObject({
      ...listRepositoriesContract.input.entries,
      type: v.optional(v.picklist(['all', 'owner', 'member', 'public', 'private'])),
      visibility: v.optional(v.picklist(['all', 'private', 'public'])),
      since: utcTimestamp,
      before: utcTimestamp,
      affiliation: v.optional(v.literal('owner')),
    }),
    v.check((x) => !x.type || (!x.visibility && !x.affiliation)),
  ),
  output: v.union([
    v.array(
      v.pipe(
        v.object({
          ...listRepositoriesContract.output.options[0].item.entries,
          ...repositoryDetailFields,
          has_downloads: v.boolean(),
        }),
        v.check((row) => !row.summaryOnly),
      ),
    ),
    listRepositoriesContract.output.options[1],
  ]),
} as const
