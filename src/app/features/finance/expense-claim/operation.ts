import * as v from 'valibot'
import { contract } from '../../../../contexts/resource/contracts/operations/expense-claim/expense-claim.contract'

export type ExpenseClaimInput = v.InferOutput<typeof contract.input>

export async function operateExpenseClaim(command: ExpenseClaimInput, signal?: AbortSignal) {
  const input = v.parse(contract.input, command)
  const response = await fetch(contract.http.path, {
    method: contract.http.method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal,
  })
  const result = v.parse(contract.outputFor(input), await response.json())
  if (result.status !== 'ok') throw result
  if (!response.ok) throw response
  return result
}
