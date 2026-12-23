import { publicResourceId } from './repository-resource-fields.schema.ts'
import { publicUser } from './repository-projection-fields.schema.ts'
import { failure, pagination, resource } from './repository-version-resource.schema.ts'
import * as v from 'valibot'

export const labelResource = v.object({
  id: publicResourceId,
  node_id: v.string(),
  url: v.string(),
  description: v.string(),
  name: v.string(),
  color: v.string(),
  default: v.boolean(),
  archived_at: v.nullable(v.string()),
  archived_by: v.nullable(publicUser),
})
export const listLabelsContract = {
  operationId: 'repository.label.listRepository',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/labels', status: 200 },
  input: v.strictObject({
    ...resource,
    ...pagination,
    name: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(128))),
    milestone: v.optional(v.pipe(v.string(), v.uuid())),
  }),
  output: v.union([v.array(labelResource), failure]),
} as const
