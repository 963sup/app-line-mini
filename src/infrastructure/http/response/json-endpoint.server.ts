import * as v from 'valibot'
import type { OperationContract, OperationDispatch } from '../../../core/operation/contract.ts'
import { privateJson } from './private-json.server.ts'

export async function jsonEndpoint<I, O extends { status: string }>(
  request: Request,
  parse: (value: unknown) => I,
  invoke: (input: I) => O | Promise<O>,
  errors: Readonly<Record<string, number>> = {},
  successStatus = 200,
) {
  let input: I
  try {
    const value =
      request.method === 'GET'
        ? Object.fromEntries(new URL(request.url).searchParams)
        : await request.json()
    input = parse(value)
  } catch {
    return privateJson({ status: 'invalid' }, 400)
  }
  const result = await invoke(input)
  const status =
    result.status === 'unauthenticated'
      ? 401
      : result.status === 'forbidden'
        ? 403
        : result.status === 'invalid'
          ? 400
          : result.status === 'conflict'
            ? 409
            : result.status === 'not-found'
              ? 404
              : Object.hasOwn(errors, result.status)
                ? errors[result.status]
                : successStatus
  return privateJson(result, status)
}

export function contractJsonEndpoint<
  I extends v.GenericSchema,
  O extends v.GenericSchema<unknown, { status: string }>,
>(
  request: Request,
  contract: (Pick<OperationContract, 'authentication' | 'operationId'> | OperationDispatch) & {
    input: I
    http: NonNullable<OperationContract['http']>
  } & ({ output: O } | { outputFor: (input: v.InferOutput<I>) => O }),
  invoke: (input: v.InferOutput<I>) => Promise<v.InferInput<O>>,
) {
  return jsonEndpoint(
    request,
    (value) => v.parse(contract.input, value),
    async (input) =>
      v.parse(
        'outputFor' in contract ? contract.outputFor(input) : contract.output,
        await invoke(input),
      ),
    {},
    contract.http.status,
  )
}
