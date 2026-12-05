// feature:new registration repository.transfer-repository
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from "../../../../integrations/http/server-function-middleware.ts"
import { parse } from "./transfer-repository.contract-input.ts"
import { perform } from "../../composition/transfer-repository.server.ts"
import { withPrincipal } from "../../../../composition/auth.server.ts"
export const run = createServerFn({ method: "POST" })
  .middleware([operationResponse])
  .validator((data: unknown) => parse(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, perform))
