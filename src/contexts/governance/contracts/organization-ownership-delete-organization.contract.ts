import * as v from 'valibot'

const name = v.pipe(v.string(), v.nonEmpty(), v.maxLength(100), v.regex(/^[^/\\]+$/))
export const deleteOrganizationContract = {
  operationId: 'organization.ownership.deleteOrganization',
  authentication: 'required',
  http: { method: 'DELETE', path: '/api/orgs/$org', status: 202 },
  input: v.strictObject({
    org: name,
    expectedVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  }),
  output: v.union([
    v.object({ status: v.literal('ok') }),
    v.object({
      status: v.picklist([
        'unauthenticated',
        'not-found',
        'forbidden',
        'invalid',
        'last-owner',
        'conflict',
      ]),
      message: v.string(),
    }),
  ]),
} as const
