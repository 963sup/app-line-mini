import { labelResource } from './repository-label-list-labels.contract.ts'
import { normalizeLabel } from '../domain/repository-label.entity.ts'
import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'

export const createLabelContract = {
  operationId: 'repository.label.createRepository',
  authentication: 'required',
  http: { method: 'POST', path: '/api/repos/$owner/$repo/labels', status: 201 },
  input: v.strictObject({
    requestId: v.pipe(v.string(), v.uuid()),
    name: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(128)),
    color: v.pipe(v.string(), v.regex(/^#?[0-9a-fA-F]{6}$/)),
    description: v.optional(v.pipe(v.string(), v.maxLength(512)), ''),
  }),
  output: v.union([v.object({ status: v.literal('ok'), ...labelResource.entries }), failure]),
} as const
export function labelFields(input: v.InferOutput<typeof createLabelContract.input>) {
  const { name, color, description } = input
  return normalizeLabel({ name, color, description })
}
