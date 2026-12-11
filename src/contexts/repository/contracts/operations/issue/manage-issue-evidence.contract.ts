import * as v from 'valibot'
import { parsedOperationInput } from '../../../../../core/operation/parsed-input.ts'
import { parseManageIssueEvidenceInput } from './manage-issue-evidence.input.ts'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'

const scope = { subject: id, repositoryId: id, issueId: id, fileId: id, revisionId: id }

const output = v.object({
  status: v.picklist(['ok', 'forbidden', 'not-found', 'conflict', 'unauthenticated']),
})

const actions = {
  link: {
    operationId: 'repository.issueEvidence.link',
    input: parsedOperationInput(
      {
        ...scope,
        action: v.literal('link'),
      },
      parseManageIssueEvidenceInput,
    ),
  },
  unlink: {
    operationId: 'repository.issueEvidence.unlink',
    input: parsedOperationInput(
      {
        ...scope,
        action: v.literal('unlink'),
      },
      parseManageIssueEvidenceInput,
    ),
  },
}

export const contract = {
  authentication: 'required',
  actions,
  input: v.union([actions.link.input, actions.unlink.input]),
  output,
} as const
