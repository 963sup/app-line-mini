import * as v from 'valibot'
import { changeOutput } from './iam-profile-change.schema.ts'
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
  http: { method: 'PATCH', path: '/api/account/locale', status: 200 },
  output: changeOutput,
} as const
