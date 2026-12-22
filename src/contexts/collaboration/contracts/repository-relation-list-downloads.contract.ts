import * as v from 'valibot'
import { failure, pagination } from './repository-version-resource.schema.ts'
import { identifier, text } from './repository-relation.schema.ts'

export const listDownloadsContract = {
  operationId: 'repository.relation.listDownloads',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/downloads', status: 200 },
  input: v.strictObject({ ...pagination }),
  output: v.union([
    v.array(v.object({ id: identifier, name: text, download_url: text, created_at: text })),
    failure,
  ]),
} as const
