import {
  repositoryFeatureFields,
  repositoryFeatureInput,
  repositoryIdentityFields,
  repositorySocialFields,
} from './repository-projection.schema.ts'
import { validHomepage } from '../domain/repository-definition.factory.ts'
import * as v from 'valibot'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'

export const createRepositoryContract = {
  operationId: 'repository.repository.create',
  authentication: 'required',
  http: { method: 'POST', path: '/api/user/repos', status: 201 },
  input: v.strictObject({
    ...repositoryFeatureInput,
    name: resourceFieldSchema,
    homepage: v.optional(v.pipe(v.string(), v.trim(), v.check(validHomepage))),
    description: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(512))),
    private: v.optional(v.literal(true)),
    visibility: v.optional(v.literal('private')),
    requestId: v.optional(v.pipe(v.string(), v.uuid())),
  }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      id: repositoryIdentityFields.id,
      name: v.string(),
      homepage: v.nullable(v.string()),
      description: v.nullable(v.string()),
      ...repositoryFeatureFields,
      mirror_url: v.nullable(v.string()),
      size: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
      ...repositorySocialFields,
      governanceVersion: v.literal(0),
      open_issues: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
      open_issues_count: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
      visibility: v.literal('private'),
      default_branch: v.string(),
      created_at: v.string(),
      updated_at: v.string(),
      pushed_at: v.null(),
      private: v.boolean(),
      archived: v.boolean(),
      fork: v.boolean(),
      node_id: v.string(),
      ...v.partial(v.omit(v.object(repositoryIdentityFields), ['id', 'name', 'node_id'])).entries,
      repository: v.object({ id: v.string(), name: v.string() }),
    }),
    v.object({
      message: v.string(),
      status: v.picklist(['not-found', 'invalid', 'forbidden', 'conflict', 'unauthenticated']),
    }),
  ]),
} as const
