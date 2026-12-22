import * as v from 'valibot'
import { failure, resource } from './repository-version-resource.schema.ts'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'

export const setPropertiesContract = {
  operationId: 'repository.repository.setProperties',
  authentication: 'required',
  http: { method: 'PATCH', path: '/api/repos/$owner/$repo/properties/values', status: 204 },
  input: v.strictObject({
    ...resource,
    subject: resourceFieldSchema,
    requestId: v.pipe(v.string(), v.uuid()),
    expectedVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
    properties: v.pipe(
      v.array(
        v.strictObject({
          property_name: v.pipe(v.string(), v.maxLength(64)),
          value: v.nullable(v.pipe(v.string(), v.maxLength(512))),
        }),
      ),
      v.maxLength(40),
    ),
  }),
  output: v.union([v.object({ status: v.literal('ok') }), failure]),
} as const
