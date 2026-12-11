import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'

const name = v.pipe(id, v.trim(), v.maxLength(80))
const output = v.object({ status: v.picklist(['ok', 'not-found', 'forbidden', 'unauthenticated']) })

const actions = {
  create: {
    operationId: 'repository.starList.create',
    input: v.object({ subject: id, name, repositoryId: v.optional(v.undefined()) }),
  },
  setMembership: {
    operationId: 'repository.starList.setMembership',
    input: v.object({ subject: id, name, repositoryId: id, included: v.boolean() }),
  },
}

export const contract = {
  authentication: 'required',
  actions,
  input: v.union([actions.create.input, actions.setMembership.input]),
  output: output,
} as const
