/** The Standard Schema v1 surface required for declaring a transport schema. */
type OperationSchema = {
  readonly '~standard': {
    readonly version: 1
    readonly validate: (value: unknown) => unknown
  }
}

/** Describes a published transport boundary and its authentication requirement. */
export interface OperationContract {
  readonly operationId: string
  readonly authentication: 'anonymous-allowed' | 'required'
  readonly input: OperationSchema
  readonly output: OperationSchema
  readonly http?: {
    readonly method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
    readonly path: `/${string}`
    readonly status: number
  }
}

/** A published dispatcher authenticates once and identifies each action independently. */
export interface OperationDispatch {
  readonly authentication: OperationContract['authentication']
  readonly actions: Readonly<
    Record<
      string,
      Pick<OperationContract, 'operationId' | 'input'> & Partial<Pick<OperationContract, 'output'>>
    >
  >
}

/** Describes how a transport selects the schema for a validated request's result. */
export type OperationOutput<TInput, TSchema extends OperationSchema> =
  | { readonly output: TSchema }
  | { readonly outputFor: (input: TInput) => TSchema }

/** Keeps result schema selection tied to the validated request, including rejected results. */
export function operationOutputFor<TInput, TSchema extends OperationSchema>(
  contract: OperationOutput<TInput, TSchema>,
  input: TInput,
): TSchema {
  return 'outputFor' in contract ? contract.outputFor(input) : contract.output
}
