import * as v from 'valibot'
import { parseManageIssueEvidenceInput } from './manage-issue-evidence.input.ts'
import {
  parsedResourceInput,
  resourceFieldSchema as id,
} from '../../../../../core/resource/input.ts'

const scope = { subject: id, repositoryId: id, issueId: id, fileId: id, revisionId: id }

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

export const contract = {
  authentication: 'required',
  actions,
  input: v.union([actions.link.input, actions.unlink.input]),
  output,
} as const
