import { organizationRepositoryFields } from './repository-projection-fields.schema.ts'
import * as v from 'valibot'
import { createRepositoryContract } from './repository-create-repository.contract.ts'

export const createOrganizationRepositoryContract = {
  operationId: 'repository.repository.createOrganizationRepository',
  authentication: 'required',
  http: { method: 'POST', path: '/api/orgs/$org/repos', status: 201 },
  input: v.strictObject({
    ...createRepositoryContract.input.entries,
    custom_properties: v.optional(v.strictObject({})),
  }),
  output: v.union([
    v.object({
      ...createRepositoryContract.output.options[0].entries,
      ...organizationRepositoryFields,
    }),
    createRepositoryContract.output.options[1],
  ]),
} as const
