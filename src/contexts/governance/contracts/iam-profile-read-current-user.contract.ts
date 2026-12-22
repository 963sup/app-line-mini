import * as v from 'valibot'

export const readCurrentUserContract = {
  operationId: 'iam.profile.readCurrent',
  authentication: 'required',
  http: { method: 'GET', path: '/api/user/', status: 200 },
  input: v.strictObject({}),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      id: v.string(),
      login: v.nullable(v.string()),
      name: v.string(),
      bio: v.nullable(v.string()),
      company: v.nullable(v.string()),
      location: v.nullable(v.string()),
      avatar_url: v.nullable(v.string()),
      type: v.literal('User'),
    }),
    v.object({
      status: v.picklist(['unauthenticated', 'forbidden', 'not-found']),
      message: v.string(),
    }),
  ]),
} as const
