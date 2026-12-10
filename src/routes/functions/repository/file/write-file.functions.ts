import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { parseWriteFileInput } from '../../../../contexts/repository/contracts/operations/file/write-file.input.ts'
import { writeFileForActor } from '../../../../bootstrap/operations/repository/file/write-file.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => parseWriteFileInput(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, writeFileForActor))
