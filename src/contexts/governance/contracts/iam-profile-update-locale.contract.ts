import { failure } from './iam-profile-change.schema.ts'
import * as v from 'valibot'
import { interfaceLocales } from '../../platform/contracts/preference-public.api.ts'
import { resourceFieldSchema } from './iam-resource-fields.schema.ts'

export const updateLocaleContract = {
  operationId: 'account.profile.setInterfaceLocale',
  input: v.strictObject({
    action: v.literal('set-interface-locale'),
    expectedSubject: resourceFieldSchema,
    locale: v.picklist(interfaceLocales),
  }),
  authentication: 'required',
  output: v.union([v.object({ status: v.literal('ok') }), v.omit(failure, ['message'])]),
} as const
