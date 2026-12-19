import * as v from 'valibot'
import { expenseClaimContract } from '../../../../contexts/operations/resource/contracts/operations/expense-claim/expense-claim.contract'

export type ExpenseClaimInput = v.InferOutput<typeof expenseClaimContract.input>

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
