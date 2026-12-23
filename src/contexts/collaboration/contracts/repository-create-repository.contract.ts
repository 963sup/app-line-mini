import {
  publicationPolicy,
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
    ...publicationPolicy,
    has_downloads: v.optional(v.literal(true)),
    auto_init: v.optional(v.literal(false)),
    is_template: v.optional(v.literal(false)),
    team_id: v.optional(v.never('A department grant requires the current team generation')),
    gitignore_template: v.optional(
      v.never('Firestore snapshots have explicit document membership'),
    ),
    license_template: v.optional(
      v.never('Terms require a separately authorized information resource'),
    ),
    hash_algorithm: v.optional(v.never('Snapshot IDs are assigned by the service')),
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
      ...repositoryIdentityFields,
      homepage: v.nullable(v.string()),
      description: v.nullable(v.string()),
      ...repositoryFeatureFields,
      mirror_url: v.nullable(v.string()),
      license: v.null(),
      language: v.null(),
      disabled: v.boolean(),
      size: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
      ...repositorySocialFields,
      governanceVersion: v.literal(0),
      open_issues: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
      open_issues_count: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
      visibility: v.literal('private'),
      default_branch: v.string(),
      created_at: v.string(),
      updated_at: v.string(),
      pushed_at: v.pipe(v.string(), v.isoTimestamp()),
      last_snapshot_at: v.null(),
      private: v.boolean(),
      archived: v.boolean(),
      fork: v.boolean(),
      repository: v.object({ id: v.string(), name: v.string() }),
    }),
    v.object({
      message: v.string(),
      status: v.picklist(['not-found', 'invalid', 'forbidden', 'conflict', 'unauthenticated']),
    }),
  ]),
} as const
