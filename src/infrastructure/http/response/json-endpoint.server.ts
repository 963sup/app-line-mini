import { readBoundedBody } from '../request/bounded-body.server.ts'
import * as v from 'valibot'
import {
  operationOutputFor,
  type OperationContract,
  type OperationDispatch,
  type OperationOutput,
} from '../../../core/operation/contract.ts'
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
    if (request.method === 'GET')
      input = parse(Object.fromEntries(new URL(request.url).searchParams))
    else {
      const bytes = await readBoundedBody(request)
      if (!bytes) return privateJson({ status: 'invalid' }, 413)
      input = parse(JSON.parse(new TextDecoder().decode(bytes)))
    }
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
  } & OperationOutput<v.InferOutput<I>, O>,
  invoke: (input: v.InferOutput<I>) => Promise<v.InferInput<O>>,
  errors: Readonly<Record<string, number>> = {},
  prepareInput: (value: unknown) => unknown = (value) => value,
) {
  return jsonEndpoint(
    request,
    (value) => v.parse(contract.input, prepareInput(value)),
    async (input) => v.parse(operationOutputFor(contract, input), await invoke(input)),
    errors,
    contract.http.status,
  )
}
