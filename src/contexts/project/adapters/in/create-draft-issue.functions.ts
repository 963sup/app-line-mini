// feature:new registration project.create-draft-issue
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from "../../../../integrations/http/server-function-middleware.ts"
import { parse } from "./create-draft-issue.contract-input.ts"
import { perform } from "../../composition/create-draft-issue.server.ts"
import { withPrincipal } from "../../../../composition/auth.server.ts"
export const run = createServerFn({ method: "POST" })
  .middleware([operationResponse])
  .validator((data: unknown) => parse(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, perform))
