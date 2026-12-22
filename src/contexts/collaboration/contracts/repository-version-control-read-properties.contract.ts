import * as v from 'valibot'
import { failure, resource } from './repository-version-resource.schema.ts'

export const readPropertiesContract = {
  operationId: 'repository.repository.properties',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repos/$owner/$repo/properties/values',
    status: 200,
  },
  input: v.strictObject({ ...resource }),
  output: v.union([v.array(v.object({ property_name: v.string(), value: v.string() })), failure]),
} as const
