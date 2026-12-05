// feature:new registration repository.set-star
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from "../../../../integrations/http/server-function-middleware.ts"
import { parse } from "./set-star.contract-input.ts"
import { perform } from "../../composition/set-star.server.ts"
import { withPrincipal } from "../../../../composition/auth.server.ts"
export const run = createServerFn({ method: "POST" })
  .middleware([operationResponse])
  .validator((data: unknown) => parse(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, perform))
