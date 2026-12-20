import * as v from 'valibot'
import { participationSchemas } from '../../operations/contracts/workforce-public.api.ts'
import type { ActivityInput } from './repository-activity.schema.ts'

const actions = {
  list: {
    operationId: 'repository.activity.list',
    input: participationSchemas.list.input,
    output: participationSchemas.list.output,
  },
  participation: {
    operationId: 'repository.activity.participation',
    input: participationSchemas.participation.input,
    output: participationSchemas.participation.output,
  },
  checkIn: {
    operationId: 'repository.activity.checkIn',
    input: participationSchemas.checkIn.input,
    output: participationSchemas.checkIn.output,
  },
  checkOut: {
    operationId: 'repository.activity.checkOut',
    input: participationSchemas.checkOut.input,
    output: participationSchemas.checkOut.output,
  },
}

export const repositoryActivityContract = {
  authentication: 'required',
  actions,
  input: v.union([
    actions.list.input,
    actions.participation.input,
    actions.checkIn.input,
    actions.checkOut.input,
  ]),
  outputFor(input: ActivityInput) {
    if (input.action === 'list') return actions.list.output
    if (input.action === 'participation') return actions.participation.output
    return actions.checkIn.output
  },
} as const
