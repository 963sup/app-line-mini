import * as v from 'valibot'
import { parseManageIssueEvidenceInput } from './repository-manage-issue-evidence-input.schema.ts'
import {
  parsedResourceInput,
  resourceFieldSchema,
} from '../../../core/resource/resource-input.core.ts'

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

const actions = {
  link: {
    operationId: 'repository.issueEvidence.link',
    input: parsedResourceInput(
      {
        ...scope,
        action: v.literal('link'),
      },
      parseManageIssueEvidenceInput,
    ),
  },
  unlink: {
    operationId: 'repository.issueEvidence.unlink',
    input: parsedResourceInput(
      {
        ...scope,
        action: v.literal('unlink'),
      },
      parseManageIssueEvidenceInput,
    ),
  },
}

export const manageIssueEvidenceContract = {
  authentication: 'required',
  actions,
  input: v.union([actions.link.input, actions.unlink.input]),
  output,
} as const
