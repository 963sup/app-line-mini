import * as v from 'valibot'
import { parseManageIssueTracesInput } from './manage-issue-traces.input.ts'
import {
  parsedResourceInput,
  resourceFieldSchema as id,
} from '../../../../../core/resource/input.ts'

const scope = {
  subject: id,
  repositoryId: id,
  contractId: id,
  itemId: id,
  issueNumber: id,
}

const output = v.object({
  status: v.picklist(['ok', 'forbidden', 'not-found', 'conflict', 'unauthenticated']),
})

const actions = {
  link: {
    operationId: 'contract.issueTrace.link',
    input: parsedResourceInput(
      {
        ...scope,
        action: v.literal('link'),
      },
      parseManageIssueTracesInput,
    ),
  },
  unlink: {
    operationId: 'contract.issueTrace.unlink',
    input: parsedResourceInput(
      {
        ...scope,
        action: v.literal('unlink'),
      },
      parseManageIssueTracesInput,
    ),
  },
}

export const contract = {
  authentication: 'required',
  actions,
  input: v.union([actions.link.input, actions.unlink.input]),
  output,
} as const
