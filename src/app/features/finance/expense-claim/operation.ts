import * as v from 'valibot'
import { contract } from '../../../../contexts/finance/contracts/operations/expense-claim/expense-claim.contract'

export type Command = v.InferOutput<typeof contract.input>

export async function operateExpenseClaim(command: Command, signal?: AbortSignal) {
  const response = await fetch(contract.http.path, {
    method: contract.http.method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(v.parse(contract.input, command)),
    signal,
  })
  const result = v.parse(contract.output, await response.json())
  if (result.status !== 'ok') throw result
  if (!response.ok) throw response
  return result
}

