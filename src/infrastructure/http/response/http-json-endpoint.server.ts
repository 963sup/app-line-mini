import { readBoundedBody } from '../request/http-bounded-body.server.ts'
import * as v from 'valibot'
import { operationOutputFor } from '../../../core/operation/operation-contract.core.ts'
import type {
  OperationContract,
  OperationDispatch,
  OperationOutput,
} from '../../../core/operation/operation-contract.core.ts'
import { privateJson } from './http-private-json.server.ts'

export async function jsonEndpoint<TInput, TOutput extends { status: string } | Array<unknown>>(
  request: Request,
  parse: (value: unknown) => TInput,
  invoke: (input: TInput) => TOutput | Promise<TOutput>,
  errors: Readonly<Record<string, number>> = {},
  successStatus: number | ((input: TInput) => number) = 200,
  describeFailure = false,
  renderSuccess?: (value: unknown) => Response,
  allowEmptyBody = false,
) {
  let input: TInput
  try {
    if (request.method === 'GET')
      input = parse(Object.fromEntries(new URL(request.url).searchParams))
    else {
      const bytes = await readBoundedBody(request)
      if (!bytes)
        return privateJson(
          { status: 'invalid', ...(describeFailure ? { message: 'Payload too large' } : {}) },
          413,
        )
      input = parse(
        (request.method === 'DELETE' || allowEmptyBody) && bytes.length === 0
          ? {}
          : JSON.parse(new TextDecoder().decode(bytes)),
      )
    }
  } catch {
    return privateJson(
      { status: 'invalid', ...(describeFailure ? { message: 'Invalid request' } : {}) },
      400,
    )
  }
  const result = await invoke(input)
  const success = typeof successStatus === 'function' ? successStatus(input) : successStatus
  if (Array.isArray(result)) return privateJson(result, success)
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
                : success
  if (renderSuccess && result.status === 'ok') return renderSuccess(result)
  return privateJson(result, status)
}

export async function contractJsonEndpoint<
  TInput extends v.GenericSchema,
  TOutput extends v.GenericSchema<unknown, { status: string } | Array<unknown>>,
  TResult = v.InferInput<TOutput>,
>(
  request: Request,
  contract: (Pick<OperationContract, 'authentication' | 'operationId'> | OperationDispatch) & {
    allowEmptyBody?: boolean
    emptySuccessObject?: true
    input: TInput
    http: NonNullable<OperationContract['http']>
    successStatusFor?: (input: v.InferOutput<TInput>) => number
  } & OperationOutput<v.InferOutput<TInput>, TOutput>,
  invoke: (input: v.InferOutput<TInput>) => Promise<TResult>,
  errors: Readonly<Record<string, number>> = {},
  prepareInput: (value: unknown) => unknown = (value) => value,
  ...projection: [TResult] extends [v.InferInput<TOutput>]
    ? [
        project?: (result: TResult, input: v.InferOutput<TInput>) => v.InferInput<TOutput>,
        successHeaders?: Headers,
        renderSuccess?: (value: unknown) => Response,
      ]
    : [
        project: (result: TResult, input: v.InferOutput<TInput>) => v.InferInput<TOutput>,
        successHeaders?: Headers,
        renderSuccess?: (value: unknown) => Response,
      ]
) {
  const response = await jsonEndpoint(
    request,
    (value) => v.parse(contract.input, prepareInput(value)),
    async (input) => {
      const result = await invoke(input)
      return v.parse(
        operationOutputFor(contract, input),
        projection[0] ? projection[0](result, input) : result,
      )
    },
    errors,
    contract.successStatusFor ?? contract.http.status,
    true,
    contract.emptySuccessObject ? () => privateJson({}, contract.http.status) : projection[2],
    contract.allowEmptyBody,
  )
  if (response.ok) projection[1]?.forEach((value, key) => response.headers.set(key, value))
  return response
}

const messages: Partial<Record<string, string>> = {
  invalid: 'Invalid request',
  forbidden: 'Forbidden',
  unauthenticated: 'Requires authentication',
  conflict: 'Conflict',
  'not-found': 'Not Found',
  limit: 'Validation Failed',
}
export async function httpResult<T extends { status: string }>(promise: Promise<T>) {
  const result = await promise
  return {
    ...result,
    message: result.status === 'ok' ? 'OK' : (messages[result.status] ?? 'Request failed'),
  }
}
