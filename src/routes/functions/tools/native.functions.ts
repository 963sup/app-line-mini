import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { parse } from 'valibot'
import { withPrincipal } from '../../../bootstrap/index.server.ts'
import { nativeTools } from '../../../bootstrap/operations/tools/native.server.ts'
import { nativeToolsInput } from '../../../bootstrap/operations/tools/native-input.ts'
import { operationResponse } from '../../../infrastructure/http/middleware/server-function-middleware.ts'

/** Repository-scoped product entry for destination-owned operations and queries. */
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => parse(nativeToolsInput, data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, nativeTools))

export type { NativeToolsInput } from '../../../bootstrap/operations/tools/native-input.ts'
export type { NativeToolRow } from '../../../bootstrap/operations/tools/native.server.ts'
