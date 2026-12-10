import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { parseReadFilesInput } from '../../../../contexts/repository/contracts/operations/file/read-files.input.ts'
import { readFilesForActor } from '../../../../bootstrap/operations/repository/file/read-files.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => parseReadFilesInput(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, readFilesForActor))
