import type { GenericSchema } from 'valibot'

export interface OperationContract {
  readonly operationId: string
  readonly authentication: 'anonymous-allowed' | 'required'
  readonly input: GenericSchema
  readonly output: GenericSchema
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
