import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'
import { hook, requestId, text, web } from './repository-relation.schema.ts'

export const createHookContract = {
  operationId: 'repository.relation.createHook',
  authentication: 'required',
  http: { method: 'POST', path: '/api/repos/$owner/$repo/hooks', status: 201 },
  input: v.strictObject({
    requestId,
    name: v.optional(v.literal('web'), 'web'),
    active: v.literal(false),
    events: v.optional(v.array(text), ['push']),
    config: v.strictObject({ url: web, content_type: v.optional(v.literal('json'), 'json') }),
  }),
  output: v.union([v.object({ status: v.literal('ok'), ...hook.entries }), failure]),
} as const
