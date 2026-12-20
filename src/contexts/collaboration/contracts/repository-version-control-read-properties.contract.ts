import * as v from 'valibot'
import { failure, propertySchema, resource } from './repository-version-resource.schema.ts'

export const readPropertiesContract = {
  operationId: 'repository.repository.properties',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repositories/$ownerId/$repositoryId/properties/values',
    status: 200,
  },
  input: v.strictObject({ ...resource }),
  output: v.union([
    v.object({ status: v.literal('ok'), properties: v.array(propertySchema), version: v.number() }),
    failure,
  ]),
} as const
