import { run as submitProjectItem } from '../../../../routes/functions/project/project-item/manage-issue-items.functions'
import type { InferOutput } from 'valibot'
import type { contract } from '../../../../contexts/project/contracts/operations/project-item/manage-issue-items.contract'

/** Add or remove an issue in a single project. Callers refresh their own list scope after success. */
export async function changeProjectItem(command: InferOutput<typeof contract.input>) {
  const result = await submitProjectItem({ data: command })
  if (result.status !== 'ok') throw result
}
