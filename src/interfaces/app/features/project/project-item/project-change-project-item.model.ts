import { run as submitProjectItem } from '../../../../../contexts/collaboration/adapters/inbound/functions/project/project-item/manage-issue-items.functions'
import type { InferOutput } from 'valibot'
import type { manageIssueItemsContract } from '../../../../../contexts/collaboration/contracts/project-item-manage-issue-items.contract'

/** Add or remove an issue in a single project. Callers refresh their own list scope after success. */
export async function changeProjectItem(
  command: InferOutput<typeof manageIssueItemsContract.input>,
) {
  const result = await submitProjectItem({ data: command })
  if (result.status !== 'ok') throw result
}
