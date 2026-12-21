import * as v from 'valibot'
import { expenseClaimContract } from '../../../../../contexts/operations/contracts/resource-expense-claim-expense-claim.contract'

export type ExpenseClaimInput = v.InferOutput<typeof expenseClaimContract.input>

export type ExpenseClaimSuccess<TAction extends ExpenseClaimInput['action']> = Extract<
  v.InferOutput<(typeof expenseClaimContract.actions)[TAction]['output']>,
  { status: 'ok' }
>

/** Match the response shape to the source operation already validated below. */
export function operateExpenseClaim<TCommand extends ExpenseClaimInput>(
  command: TCommand,
  signal?: AbortSignal,
): Promise<ExpenseClaimSuccess<TCommand['action']>>
export async function operateExpenseClaim(command: ExpenseClaimInput, signal?: AbortSignal) {
  const input = v.parse(expenseClaimContract.input, command)
  const response = await fetch(expenseClaimContract.http.path, {
    method: expenseClaimContract.http.method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal,
  })
  const result = v.parse(expenseClaimContract.outputFor(input), await response.json())
  if (result.status !== 'ok') throw result
  if (!response.ok) throw response
  return result
}
