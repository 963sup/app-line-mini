import * as v from 'valibot'
import { publicUser } from './repository-projection-fields.schema.ts'
import { failure, pagination, resource } from './repository-version-resource.schema.ts'

const contributions = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
export const listContributorsContract = {
  operationId: 'repository.contribution.listContributors',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/contributors', status: 200 },
  input: v.strictObject({
    ...resource,
    ...pagination,
    anon: v.optional(
      v.pipe(
        v.picklist(['1', 'true', '0', 'false']),
        v.transform((value) => value === 'true' || value === '1'),
      ),
    ),
  }),
  output: v.union([
    v.array(
      v.union([
        v.object({ ...publicUser.entries, contributions }),
        v.strictObject({ type: v.literal('Anonymous'), contributions }),
      ]),
    ),
    failure,
  ]),
} as const
