import { resourceFieldSchema, resourceInputSchema } from './repository-resource-fields.schema.ts'
import * as v from 'valibot'
import { parseManageIssueEvidenceInput } from './repository-manage-issue-evidence-input.schema.ts'

const scope = {
  subject: resourceFieldSchema,
  repositoryId: resourceFieldSchema,
  issueId: resourceFieldSchema,
  fileId: resourceFieldSchema,
  revisionId: resourceFieldSchema,
}

const output = v.object({
  status: v.picklist(['ok', 'forbidden', 'not-found', 'conflict', 'unauthenticated']),
})

const inputSchema = resourceInputSchema(parseManageIssueEvidenceInput)
const actions = {
  link: {
    operationId: 'repository.issueEvidence.link',
    input: inputSchema({
      ...scope,
      action: v.literal('link'),
    }),
  },
  unlink: {
    operationId: 'repository.issueEvidence.unlink',
    input: inputSchema({
      ...scope,
      action: v.literal('unlink'),
    }),
  },
}

export const manageIssueEvidenceContract = {
  authentication: 'required',
  actions,
  input: v.union([actions.link.input, actions.unlink.input]),
  output,
} as const
